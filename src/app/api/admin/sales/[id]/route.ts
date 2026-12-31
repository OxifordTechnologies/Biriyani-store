import { and, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { extractRows, getDb, schema } from "@/db";
import { ORDER_SOURCES, PAYMENT_METHODS } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { describeDbError } from "@/lib/db-errors";
import { getClientIp } from "@/lib/rate-limit";

const patchSaleSchema = z.object({
  productName: z.string().trim().min(1).max(140).optional(),
  quantity: z.coerce.number().int().min(1).max(5000).optional(),
  unitPrice: z.coerce.number().min(0).max(1000000).optional(),
  discount: z.coerce.number().min(0).max(1000000).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  fulfillmentType: z.enum(["pickup", "delivery", "dine_in"]).optional(),
  source: z.enum(ORDER_SOURCES).optional(),
  customerName: z.string().trim().max(140).nullable().optional(),
  customerMobile: z.string().trim().max(20).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  isVoided: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi("sales:create");
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const saleId = Number(rawId);
  if (!Number.isInteger(saleId) || saleId <= 0) {
    return NextResponse.json({ error: "Invalid sale ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = patchSaleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation error" },
      { status: 400 },
    );
  }

  const d = parsed.data;

  try {
    const db = getDb();
    const result = await db.transaction(async (tx) => {
      const [before] = await tx
        .select()
        .from(schema.salesRecords)
        .where(eq(schema.salesRecords.id, saleId))
        .limit(1);

      if (!before) return { error: "Sale record not found", status: 404 as const };

      const nextQty = d.quantity ?? before.quantity;
      const nextUnitPrice = d.unitPrice ?? Number(before.unitPrice);
      const nextDiscount = d.discount ?? Number(before.discount);
      const nextVoided = d.isVoided ?? before.isVoided;
      const nextTotal = Math.max(
        0,
        Math.round((nextQty * nextUnitPrice - nextDiscount) * 100) / 100,
      );

      // Reconcile daily_biryani_stock.soldQty when quantity or voided state changes
      if (before.productId) {
        const prevEffective = before.isVoided ? 0 : before.quantity;
        const nextEffective = nextVoided ? 0 : nextQty;
        const diff = nextEffective - prevEffective;

        if (diff !== 0) {
          const lockedRaw = await tx.execute(
            sql`SELECT id, sold_qty FROM daily_biryani_stock WHERE business_date = ${before.businessDate} AND product_id = ${before.productId} FOR UPDATE`,
          );
          const rows = extractRows<{ id: number; sold_qty: number }>(lockedRaw);
          const stock = rows[0];
          if (stock) {
            await tx
              .update(schema.dailyBiryaniStock)
              .set({ soldQty: Math.max(0, stock.sold_qty + diff) })
              .where(
                and(
                  eq(schema.dailyBiryaniStock.id, stock.id),
                ),
              );
          }
        }
      }

      await tx
        .update(schema.salesRecords)
        .set({
          productName: d.productName ?? before.productName,
          quantity: nextQty,
          unitPrice: nextUnitPrice.toFixed(2),
          discount: nextDiscount.toFixed(2),
          totalAmount: nextTotal.toFixed(2),
          paymentMethod: d.paymentMethod ?? before.paymentMethod,
          fulfillmentType: d.fulfillmentType ?? before.fulfillmentType,
          source: d.source ?? before.source,
          customerName:
            d.customerName !== undefined ? d.customerName : before.customerName,
          customerMobile:
            d.customerMobile !== undefined
              ? d.customerMobile
              : before.customerMobile,
          notes: d.notes !== undefined ? d.notes : before.notes,
          isVoided: nextVoided,
        })
        .where(eq(schema.salesRecords.id, saleId));

      return {
        ok: true as const,
        before: {
          productName: before.productName,
          quantity: before.quantity,
          totalAmount: Number(before.totalAmount),
          isVoided: before.isVoided,
        },
        after: {
          productName: d.productName ?? before.productName,
          quantity: nextQty,
          totalAmount: nextTotal,
          isVoided: nextVoided,
        },
      };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await recordAuditLog({
      user: auth.user,
      action:
        d.isVoided !== undefined && d.isVoided !== result.before.isVoided
          ? d.isVoided
            ? "sale.voided"
            : "sale.restored"
          : "sale.updated",
      entityType: "sales_record",
      entityId: saleId,
      beforeData: result.before,
      afterData: result.after,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ ok: true, totalAmount: result.after.totalAmount });
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}
