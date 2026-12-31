import { eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import {
  ensureCustomerAuthSchema,
  getCurrentCustomer,
} from "@/lib/customer-auth";
import { normalizePhone, validIndianPhone } from "@/lib/format";
import { getIstDateString } from "@/lib/ist";
import { getPublicMenu, getPublicSettings } from "@/lib/settings";

const createOrderSchema = z.object({
  orderCode: z.string().trim().min(4).max(40),
  name: z.string().trim().min(1).max(140),
  mobile: z.string().trim().min(10).max(20),
  whatsapp: z.string().trim().max(20).optional(),
  email: z.string().trim().max(191).optional(),
  orderType: z.enum(["Home Delivery", "Pickup"]),
  deliveryAddress: z.string().trim().max(400).optional(),
  landmark: z.string().trim().max(160).optional(),
  scheduledDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  scheduledTime: z
    .string()
    .trim()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),
  spicePreference: z.string().trim().max(32).optional(),
  notes: z.string().trim().max(500).optional(),
  items: z
    .array(
      z.object({
        slug: z.string().trim().min(1),
        quantity: z.number().int().min(1).max(99),
      }),
    )
    .min(1)
    .max(20),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid order details." },
      { status: 400 },
    );
  }

  const data = parsed.data;
  if (!validIndianPhone(data.mobile)) {
    return NextResponse.json(
      { error: "Enter a valid Indian mobile number." },
      { status: 400 },
    );
  }

  const mobile = normalizePhone(data.mobile);
  const whatsapp =
    data.whatsapp && validIndianPhone(data.whatsapp)
      ? normalizePhone(data.whatsapp)
      : mobile;
  const email =
    data.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)
      ? data.email.toLowerCase()
      : null;

  try {
    await ensureCustomerAuthSchema();
    const db = getDb();

    // Idempotency check by orderCode
    const [existingOrder] = await db
      .select({ id: schema.orders.id, orderCode: schema.orders.orderCode })
      .from(schema.orders)
      .where(eq(schema.orders.orderCode, data.orderCode))
      .limit(1);

    if (existingOrder) {
      return NextResponse.json({
        id: existingOrder.id,
        orderCode: existingOrder.orderCode,
        saved: true,
        duplicate: true,
      });
    }

    const [settings, menu, loggedInCustomer] = await Promise.all([
      getPublicSettings(),
      getPublicMenu(),
      getCurrentCustomer(),
    ]);

    const menuMap = new Map(menu.map((m) => [m.slug, m]));
    const resolvedItems = data.items
      .map((item) => {
        const product = menuMap.get(item.slug);
        if (!product) return null;
        const unitPrice = product.offerPrice ?? product.price;
        return {
          productId: product.id > 0 ? product.id : null,
          productName: product.nameEn,
          quantity: item.quantity,
          unitPrice,
          lineTotal: unitPrice * item.quantity,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (resolvedItems.length === 0) {
      return NextResponse.json(
        { error: "No valid menu items found." },
        { status: 400 },
      );
    }

    const subtotal = resolvedItems.reduce((s, i) => s + i.lineTotal, 0);
    const deliveryCharge =
      data.orderType === "Pickup" ? 0 : (settings.deliveryFee ?? 0);
    const extraCharge = settings.extraCharge ?? 0;
    const totalAmount = subtotal + deliveryCharge + extraCharge;
    const businessDate = getIstDateString();

    // Resolve customerId (logged-in account > existing mobile > new guest row)
    let customerId: number | null = loggedInCustomer?.id ?? null;
    if (!customerId) {
      const [existingCustomer] = await db
        .select({ id: schema.customers.id })
        .from(schema.customers)
        .where(eq(schema.customers.mobile, mobile))
        .limit(1);

      if (existingCustomer) {
        customerId = existingCustomer.id;
      } else {
        const [newGuest] = await db
          .insert(schema.customers)
          .values({
            name: data.name,
            mobile,
            whatsapp,
            email,
            addresses: data.deliveryAddress ? [data.deliveryAddress] : [],
          })
          .returning({ id: schema.customers.id });
        customerId = newGuest.id;
      }
    }

    const [createdOrder] = await db
      .insert(schema.orders)
      .values({
        orderCode: data.orderCode,
        businessDate,
        customerId,
        customerName: data.name,
        customerMobile: mobile,
        customerWhatsapp: whatsapp,
        fulfillmentType: data.orderType === "Pickup" ? "pickup" : "delivery",
        deliveryAddress:
          data.orderType === "Home Delivery"
            ? (data.deliveryAddress ?? null)
            : null,
        landmark:
          data.orderType === "Home Delivery" ? (data.landmark ?? null) : null,
        scheduledDate: data.scheduledDate ?? null,
        scheduledTime: data.scheduledTime ?? null,
        spicePreference: data.spicePreference ?? "Normal",
        cookingInstructions: data.notes ?? null,
        subtotal: subtotal.toFixed(2),
        deliveryCharge: deliveryCharge.toFixed(2),
        extraCharge: extraCharge.toFixed(2),
        discountAmount: "0.00",
        totalAmount: totalAmount.toFixed(2),
        paymentMethod: "cod",
        status: "pending",
        source: "website",
      })
      .returning({ id: schema.orders.id, orderCode: schema.orders.orderCode });

    await db.insert(schema.orderItems).values(
      resolvedItems.map((item) => ({
        orderId: createdOrder.id,
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toFixed(2),
        lineTotal: item.lineTotal.toFixed(2),
      })),
    );

    if (customerId) {
      await db
        .update(schema.customers)
        .set({
          totalOrders: sql`${schema.customers.totalOrders} + 1`,
          totalSpent: sql`${schema.customers.totalSpent} + ${totalAmount.toFixed(2)}`,
          lastOrderDate: businessDate,
        })
        .where(eq(schema.customers.id, customerId));
    }

    return NextResponse.json(
      { id: createdOrder.id, orderCode: createdOrder.orderCode, saved: true },
      { status: 201 },
    );
  } catch (err) {
    console.error("Storefront order save error:", err);
    return NextResponse.json(
      { error: "Could not save order." },
      { status: 500 },
    );
  }
}
