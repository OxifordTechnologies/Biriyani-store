import { randomUUID } from "crypto";
import { and, asc, between, desc, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { extractRows, getDb, schema } from "@/db";
import { ORDER_SOURCES, PAYMENT_METHODS } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { computeAvailableBiryani, computeRecipeCost } from "@/lib/costing";
import { describeDbError } from "@/lib/db-errors";
import { normalizePhone, validIndianPhone } from "@/lib/format";
import {
  getDateRangePreset,
  getIstDateString,
  getIstTimeString,
} from "@/lib/ist";
import { getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const createSaleSchema = z.object({
  idempotencyKey: z.string().trim().min(6).max(80).optional(),
  businessDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  saleTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  productId: z.coerce.number().int().positive().optional().nullable(),
  productName: z.string().trim().min(1, "Enter product name").max(140),
  quantity: z.coerce.number().int().min(1, "Minimum quantity is 1").max(5000),
  unitPrice: z.coerce.number().min(0, "Price cannot be negative").max(1000000),
  discount: z.coerce.number().min(0).max(1000000).default(0),
  paymentMethod: z.enum(PAYMENT_METHODS).default("cash"),
  fulfillmentType: z.enum(["pickup", "delivery", "dine_in"]).default("pickup"),
  source: z.enum(ORDER_SOURCES).default("walk_in"),
  customerName: z.string().trim().max(140).optional().nullable(),
  customerMobile: z.string().trim().max(20).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  deductDailyStock: z.boolean().default(true),
  allowOverdraft: z.boolean().default(false),
});

export async function GET(req: Request) {
  const auth = await requireAdminApi("sales:create");
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const range = getDateRangePreset(
    url.searchParams.get("range"),
    url.searchParams.get("from"),
    url.searchParams.get("to"),
  );
  const source = url.searchParams.get("source");
  const paymentMethod = url.searchParams.get("paymentMethod");
  const search = url.searchParams.get("search")?.trim().toLowerCase() ?? "";
  const includeVoided = url.searchParams.get("includeVoided") === "1";

  try {
    const db = getDb();
    const conditions = [
      between(schema.salesRecords.businessDate, range.from, range.to),
    ];
    if (!includeVoided) {
      conditions.push(eq(schema.salesRecords.isVoided, false));
    }
    if (source && source !== "all" && (ORDER_SOURCES as readonly string[]).includes(source)) {
      conditions.push(eq(schema.salesRecords.source, source as (typeof ORDER_SOURCES)[number]));
    }
    if (
      paymentMethod &&
      paymentMethod !== "all" &&
      (PAYMENT_METHODS as readonly string[]).includes(paymentMethod)
    ) {
      conditions.push(
        eq(
          schema.salesRecords.paymentMethod,
          paymentMethod as (typeof PAYMENT_METHODS)[number],
        ),
      );
    }

    const rawSales = await db
      .select()
      .from(schema.salesRecords)
      .where(and(...conditions))
      .orderBy(
        desc(schema.salesRecords.businessDate),
        desc(schema.salesRecords.saleTime),
        desc(schema.salesRecords.id),
      );

    const sales = rawSales
      .filter((r) => {
        if (!search) return true;
        const hay = `${r.productName} ${r.customerName ?? ""} ${r.customerMobile ?? ""} ${r.notes ?? ""} ${r.source}`.toLowerCase();
        return hay.includes(search);
      })
      .map((r) => ({
        ...r,
        unitPrice: Number(r.unitPrice),
        discount: Number(r.discount),
        totalAmount: Number(r.totalAmount),
        costEstimate: r.costEstimate !== null ? Number(r.costEstimate) : null,
      }));

    // Summary stats over non-voided rows
    const active = sales.filter((s) => !s.isVoided);
    let totalRevenue = 0;
    let totalDiscount = 0;
    let totalQuantity = 0;
    let biryanisSold = 0;

    const byProduct = new Map<
      string,
      { name: string; qty: number; revenue: number; profit: number | null }
    >();
    const bySourceMap = new Map<string, { total: number; count: number }>();
    const byPaymentMap = new Map<string, { total: number; count: number }>();
    const byHourMap = new Map<number, { hour: string; revenue: number; qty: number }>();

    for (let h = 8; h <= 22; h++) {
      const label = `${String(h).padStart(2, "0")}:00`;
      byHourMap.set(h, { hour: label, revenue: 0, qty: 0 });
    }

    for (const s of active) {
      totalRevenue += s.totalAmount;
      totalDiscount += s.discount;
      totalQuantity += s.quantity;
      if (/biriyani|biryani|ബിരിയാണി/i.test(s.productName)) {
        biryanisSold += s.quantity;
      }

      const pKey = s.productName.trim();
      const pe = byProduct.get(pKey) ?? {
        name: pKey,
        qty: 0,
        revenue: 0,
        profit: null,
      };
      pe.qty += s.quantity;
      pe.revenue += s.totalAmount;
      if (s.costEstimate !== null) {
        pe.profit = (pe.profit ?? 0) + (s.totalAmount - s.costEstimate);
      }
      byProduct.set(pKey, pe);

      const se = bySourceMap.get(s.source) ?? { total: 0, count: 0 };
      se.total += s.totalAmount;
      se.count += 1;
      bySourceMap.set(s.source, se);

      const pme = byPaymentMap.get(s.paymentMethod) ?? { total: 0, count: 0 };
      pme.total += s.totalAmount;
      pme.count += 1;
      byPaymentMap.set(s.paymentMethod, pme);

      const hr = Number(s.saleTime.slice(0, 2));
      if (Number.isFinite(hr) && byHourMap.has(hr)) {
        const he = byHourMap.get(hr)!;
        he.revenue += s.totalAmount;
        he.qty += s.quantity;
      }
    }

    const sortedByQty = [...byProduct.values()].sort((a, b) => b.qty - a.qty);
    const sortedByProfit = [...byProduct.values()]
      .filter((p) => p.profit !== null)
      .sort((a, b) => (b.profit ?? 0) - (a.profit ?? 0));

    // Today's unsold biryani count
    const todayIst = getIstDateString();
    const todayStockRows = await db
      .select()
      .from(schema.dailyBiryaniStock)
      .where(eq(schema.dailyBiryaniStock.businessDate, todayIst));
    const unsoldPortionsToday = todayStockRows.reduce(
      (sum, row) => sum + computeAvailableBiryani(row).availableQty,
      0,
    );

    const products = await db
      .select({
        id: schema.products.id,
        nameEn: schema.products.nameEn,
        nameMl: schema.products.nameMl,
        price: schema.products.price,
        offerPrice: schema.products.offerPrice,
        isBiryaniItem: schema.products.isBiryaniItem,
      })
      .from(schema.products)
      .where(eq(schema.products.isEnabled, true))
      .orderBy(asc(schema.products.sortOrder), asc(schema.products.nameEn));

    return NextResponse.json({
      range,
      sales,
      products: products.map((p) => ({
        ...p,
        price: Number(p.offerPrice ?? p.price),
      })),
      summary: {
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        totalDiscount: Math.round(totalDiscount * 100) / 100,
        totalQuantity,
        biryanisSold,
        saleCount: active.length,
        averageSaleValue:
          active.length > 0
            ? Math.round((totalRevenue / active.length) * 100) / 100
            : 0,
        highestSellingProduct: sortedByQty[0] ?? null,
        mostProfitableProduct: sortedByProfit[0] ?? null,
        unsoldPortionsToday,
        byHour: [...byHourMap.values()],
        bySource: [...bySourceMap.entries()].map(([src, v]) => ({
          source: src,
          ...v,
        })),
        byPaymentMethod: [...byPaymentMap.entries()].map(([method, v]) => ({
          method,
          ...v,
        })),
      },
    });
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminApi("sales:create");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createSaleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation error" },
      { status: 400 },
    );
  }

  const d = parsed.data;
  const businessDate = d.businessDate ?? getIstDateString();
  const saleTime = d.saleTime ?? getIstTimeString();
  const idempotencyKey = d.idempotencyKey ?? `manual-${randomUUID()}`;
  const gross = d.quantity * d.unitPrice;
  const totalAmount = Math.max(0, Math.round((gross - d.discount) * 100) / 100);

  try {
    const db = getDb();

    // Prevent duplicate sales entry
    const [dup] = await db
      .select({ id: schema.salesRecords.id })
      .from(schema.salesRecords)
      .where(eq(schema.salesRecords.idempotencyKey, idempotencyKey))
      .limit(1);

    if (dup) {
      return NextResponse.json(
        { error: "Duplicate sale entry prevented. This entry was already saved." },
        { status: 409 },
      );
    }

    const result = await db.transaction(async (tx) => {
      let costEstimate: number | null = null;

      if (d.productId) {
        // Compute recipe unit cost if available
        const [recipe] = await tx
          .select()
          .from(schema.recipes)
          .where(eq(schema.recipes.productId, d.productId))
          .limit(1);

        if (recipe) {
          const rItems = await tx
            .select({
              ingredientId: schema.recipeItems.ingredientId,
              name: schema.ingredients.name,
              quantityPerBatch: schema.recipeItems.quantityPerBatch,
              unitCost: schema.ingredients.unitCost,
            })
            .from(schema.recipeItems)
            .innerJoin(
              schema.ingredients,
              eq(schema.recipeItems.ingredientId, schema.ingredients.id),
            )
            .where(eq(schema.recipeItems.recipeId, recipe.id));

          const costing = computeRecipeCost({
            batchPortions: recipe.batchPortions,
            gasCostPerBatch: Number(recipe.gasCostPerBatch),
            packagingCostPerPortion: Number(recipe.packagingCostPerPortion),
            labourCostPerBatch: Number(recipe.labourCostPerBatch),
            targetMarginPercent: Number(recipe.targetMarginPercent),
            sellingPrice: d.unitPrice,
            items: rItems.map((i) => ({
              ingredientId: i.ingredientId,
              name: i.name,
              quantityPerBatch: Number(i.quantityPerBatch),
              unitCost: Number(i.unitCost),
            })),
          });
          costEstimate = Math.round(costing.totalCostPerPortion * d.quantity * 100) / 100;
        }

        // Atomically deduct daily biryani stock if tracked for this date
        if (d.deductDailyStock) {
          const lockedRaw = await tx.execute(
            sql`SELECT id, prepared_qty, reserved_qty, sold_qty, wasted_qty, unit_cost_snapshot FROM daily_biryani_stock WHERE business_date = ${businessDate} AND product_id = ${d.productId} FOR UPDATE`,
          );
          const rows = extractRows<{
            id: number;
            prepared_qty: number;
            reserved_qty: number;
            sold_qty: number;
            wasted_qty: number;
            unit_cost_snapshot: string | null;
          }>(lockedRaw);
          const stock = rows[0];

          if (stock) {
            const avail = computeAvailableBiryani({
              preparedQty: stock.prepared_qty,
              reservedQty: stock.reserved_qty,
              soldQty: stock.sold_qty,
              wastedQty: stock.wasted_qty,
            }).availableQty;

            if (!d.allowOverdraft && stock.prepared_qty > 0 && d.quantity > avail) {
              return {
                error: `Only ${avail} portion(s) remaining in today's stock. Update Biryani Stock or tick 'Allow overdraft'.`,
                status: 409 as const,
              };
            }

            if (costEstimate === null && stock.unit_cost_snapshot !== null) {
              costEstimate =
                Math.round(Number(stock.unit_cost_snapshot) * d.quantity * 100) / 100;
            }

            await tx
              .update(schema.dailyBiryaniStock)
              .set({ soldQty: stock.sold_qty + d.quantity })
              .where(eq(schema.dailyBiryaniStock.id, stock.id));
          }
        }
      }

      const [ins] = await tx
        .insert(schema.salesRecords)
        .values({
          idempotencyKey,
          businessDate,
          saleTime,
          productId: d.productId ?? null,
          productName: d.productName,
          quantity: d.quantity,
          unitPrice: d.unitPrice.toFixed(2),
          discount: d.discount.toFixed(2),
          totalAmount: totalAmount.toFixed(2),
          costEstimate: costEstimate !== null ? costEstimate.toFixed(2) : null,
          paymentMethod: d.paymentMethod,
          fulfillmentType: d.fulfillmentType,
          source: d.source,
          customerName: d.customerName || null,
          customerMobile: d.customerMobile || null,
          isVoided: false,
          notes: d.notes || null,
          createdByUserId: auth.user.id,
        })
        .returning({ id: schema.salesRecords.id });

      // Upsert customer if a valid Indian mobile number was provided
      if (d.customerMobile && validIndianPhone(d.customerMobile)) {
        const mobile = normalizePhone(d.customerMobile);
        const [cust] = await tx
          .select()
          .from(schema.customers)
          .where(eq(schema.customers.mobile, mobile))
          .limit(1);

        if (cust) {
          await tx
            .update(schema.customers)
            .set({
              name: d.customerName || cust.name,
              totalOrders: cust.totalOrders + 1,
              totalSpent: (Number(cust.totalSpent) + totalAmount).toFixed(2),
              lastOrderDate: businessDate,
            })
            .where(eq(schema.customers.id, cust.id));
        } else {
          await tx.insert(schema.customers).values({
            name: d.customerName || "Walk-in Customer",
            mobile,
            whatsapp: mobile,
            totalOrders: 1,
            totalSpent: totalAmount.toFixed(2),
            lastOrderDate: businessDate,
          });
        }
      }

      return { ok: true as const, id: ins.id, totalAmount, costEstimate };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await recordAuditLog({
      user: auth.user,
      action: "sale.created",
      entityType: "sales_record",
      entityId: result.id,
      afterData: {
        productName: d.productName,
        quantity: d.quantity,
        totalAmount: result.totalAmount,
        source: d.source,
        paymentMethod: d.paymentMethod,
      },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}
