import { desc, eq, inArray, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import {
  ensureCustomerAuthSchema,
  getCurrentCustomer,
} from "@/lib/customer-auth";

export async function GET() {
  const customer = await getCurrentCustomer();
  if (!customer) {
    return NextResponse.json({ error: "Please login first." }, { status: 401 });
  }

  try {
    await ensureCustomerAuthSchema();
    const db = getDb();

    const orderRows = await db
      .select()
      .from(schema.orders)
      .where(
        or(
          eq(schema.orders.customerId, customer.id),
          eq(schema.orders.customerMobile, customer.mobile),
        ),
      )
      .orderBy(desc(schema.orders.createdAt))
      .limit(50);

    const orderIds = orderRows.map((o) => o.id);
    const itemsByOrder = new Map<
      number,
      {
        id: number;
        slug: string | null;
        productName: string;
        quantity: number;
        unitPrice: number;
        lineTotal: number;
      }[]
    >();

    if (orderIds.length > 0) {
      const itemRows = await db
        .select({
          id: schema.orderItems.id,
          orderId: schema.orderItems.orderId,
          productName: schema.orderItems.productName,
          quantity: schema.orderItems.quantity,
          unitPrice: schema.orderItems.unitPrice,
          lineTotal: schema.orderItems.lineTotal,
          slug: schema.products.slug,
        })
        .from(schema.orderItems)
        .leftJoin(
          schema.products,
          eq(schema.orderItems.productId, schema.products.id),
        )
        .where(inArray(schema.orderItems.orderId, orderIds));

      for (const row of itemRows) {
        const list = itemsByOrder.get(row.orderId) ?? [];
        list.push({
          id: row.id,
          slug: row.slug ?? null,
          productName: row.productName,
          quantity: row.quantity,
          unitPrice: Number(row.unitPrice),
          lineTotal: Number(row.lineTotal),
        });
        itemsByOrder.set(row.orderId, list);
      }
    }

    const formattedOrders = orderRows.map((o) => {
      const items = itemsByOrder.get(o.id) ?? [];
      const totalPlates = items.reduce((sum, i) => sum + i.quantity, 0);
      return {
        id: o.id,
        orderCode: o.orderCode,
        businessDate: o.businessDate,
        fulfillmentType: o.fulfillmentType,
        deliveryAddress: o.deliveryAddress,
        scheduledDate: o.scheduledDate,
        scheduledTime: o.scheduledTime,
        spicePreference: o.spicePreference,
        cookingInstructions: o.cookingInstructions,
        subtotal: Number(o.subtotal),
        deliveryCharge: Number(o.deliveryCharge),
        extraCharge: Number(o.extraCharge),
        discountAmount: Number(o.discountAmount),
        totalAmount: Number(o.totalAmount),
        status: o.status,
        paymentMethod: o.paymentMethod,
        createdAt: o.createdAt.toISOString(),
        totalPlates,
        items,
      };
    });

    const summary = {
      orderCount: formattedOrders.length,
      totalPlates: formattedOrders.reduce((s, o) => s + o.totalPlates, 0),
      totalSpent: formattedOrders
        .filter((o) => o.status !== "cancelled")
        .reduce((s, o) => s + o.totalAmount, 0),
    };

    return NextResponse.json({ summary, orders: formattedOrders });
  } catch (err) {
    console.error("Customer orders fetch error:", err);
    return NextResponse.json(
      { error: "Could not load your orders." },
      { status: 500 },
    );
  }
}
