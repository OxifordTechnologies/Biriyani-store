import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { extractRows, getDb, schema } from "@/db";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { computeAvailableBiryani, computeRecipeCost } from "@/lib/costing";
import { describeDbError } from "@/lib/db-errors";
import { getIstDateString, isValidYmd, shiftIstDate } from "@/lib/ist";
import { getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const upsertSchema = z.object({
  businessDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  productId: z.coerce.number().int().positive(),
  mode: z.enum(["set", "add_prepared", "add_wasted"]).default("set"),
  preparedQty: z.coerce.number().int().min(0).max(100000).optional(),
  wastedQty: z.coerce.number().int().min(0).max(100000).optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export async function GET(req: Request) {
  const auth = await requireAdminApi("dashboard:view");
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const rawDate = url.searchParams.get("date");
  const businessDate = isValidYmd(rawDate) ? rawDate : getIstDateString();
  const weekStart = shiftIstDate(businessDate, -6);

  try {
    const db = getDb();

    const products = await db
      .select({
        id: schema.products.id,
        nameEn: schema.products.nameEn,
        nameMl: schema.products.nameMl,
        price: schema.products.price,
        isBiryaniItem: schema.products.isBiryaniItem,
        trackDailyStock: schema.products.trackDailyStock,
      })
      .from(schema.products)
      .where(eq(schema.products.isEnabled, true))
      .orderBy(asc(schema.products.sortOrder), asc(schema.products.nameEn));

    const stockRows = await db
      .select()
      .from(schema.dailyBiryaniStock)
      .where(eq(schema.dailyBiryaniStock.businessDate, businessDate));

    const stockMap = new Map(stockRows.map((s) => [s.productId, s]));

    const items = products
      .filter((p) => p.trackDailyStock || p.isBiryaniItem || stockMap.has(p.id))
      .map((p) => {
        const s = stockMap.get(p.id);
        const preparedQty = s?.preparedQty ?? 0;
        const reservedQty = s?.reservedQty ?? 0;
        const soldQty = s?.soldQty ?? 0;
        const wastedQty = s?.wastedQty ?? 0;
        const calc = computeAvailableBiryani({
          preparedQty,
          reservedQty,
          soldQty,
          wastedQty,
        });
        return {
          productId: p.id,
          nameEn: p.nameEn,
          nameMl: p.nameMl,
          price: Number(p.price),
          businessDate,
          preparedQty,
          reservedQty,
          soldQty,
          wastedQty,
          unitCostSnapshot:
            s?.unitCostSnapshot !== null && s?.unitCostSnapshot !== undefined
              ? Number(s.unitCostSnapshot)
              : null,
          notes: s?.notes ?? null,
          ...calc,
        };
      });

    const historyRows = await db
      .select({
        id: schema.dailyBiryaniStock.id,
        businessDate: schema.dailyBiryaniStock.businessDate,
        productName: schema.products.nameEn,
        preparedQty: schema.dailyBiryaniStock.preparedQty,
        reservedQty: schema.dailyBiryaniStock.reservedQty,
        soldQty: schema.dailyBiryaniStock.soldQty,
        wastedQty: schema.dailyBiryaniStock.wastedQty,
      })
      .from(schema.dailyBiryaniStock)
      .innerJoin(
        schema.products,
        eq(schema.dailyBiryaniStock.productId, schema.products.id),
      )
      .where(gte(schema.dailyBiryaniStock.businessDate, weekStart))
      .orderBy(desc(schema.dailyBiryaniStock.businessDate));

    return NextResponse.json({
      businessDate,
      items,
      history: historyRows.map((h) => ({
        ...h,
        ...computeAvailableBiryani(h),
      })),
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
  const auth = await requireAdminApi("inventory:manage");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = upsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation error" },
      { status: 400 },
    );
  }

  const d = parsed.data;
  const businessDate = d.businessDate ?? getIstDateString();

  try {
    const db = getDb();

    const result = await db.transaction(async (tx) => {
      const [product] = await tx
        .select()
        .from(schema.products)
        .where(eq(schema.products.id, d.productId))
        .limit(1);

      if (!product) {
        return { error: "Product not found", status: 404 as const };
      }

      // Compute current recipe unit cost snapshot if recipe exists
      let unitCostSnapshot: number | null = null;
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

        const cost = computeRecipeCost({
          batchPortions: recipe.batchPortions,
          gasCostPerBatch: Number(recipe.gasCostPerBatch),
          packagingCostPerPortion: Number(recipe.packagingCostPerPortion),
          labourCostPerBatch: Number(recipe.labourCostPerBatch),
          targetMarginPercent: Number(recipe.targetMarginPercent),
          sellingPrice: Number(product.price),
          items: rItems.map((i) => ({
            ingredientId: i.ingredientId,
            name: i.name,
            quantityPerBatch: Number(i.quantityPerBatch),
            unitCost: Number(i.unitCost),
          })),
        });
        unitCostSnapshot = cost.totalCostPerPortion;
      }

      // Ensure row exists before FOR UPDATE lock
      await tx
        .insert(schema.dailyBiryaniStock)
        .values({
          businessDate,
          productId: d.productId,
          preparedQty: 0,
          reservedQty: 0,
          soldQty: 0,
          wastedQty: 0,
          unitCostSnapshot: unitCostSnapshot !== null ? unitCostSnapshot.toFixed(2) : null,
        })
        .onConflictDoUpdate({
          target: [
            schema.dailyBiryaniStock.businessDate,
            schema.dailyBiryaniStock.productId,
          ],
          set: { updatedAt: new Date() },
        });

      const lockedRaw = await tx.execute(
        sql`SELECT id, prepared_qty, reserved_qty, sold_qty, wasted_qty, notes FROM daily_biryani_stock WHERE business_date = ${businessDate} AND product_id = ${d.productId} FOR UPDATE`,
      );
      const lockedRows = extractRows<{
        id: number;
        prepared_qty: number;
        reserved_qty: number;
        sold_qty: number;
        wasted_qty: number;
        notes: string | null;
      }>(lockedRaw);
      const row = lockedRows[0];

      let nextPrepared = row.prepared_qty;
      let nextWasted = row.wasted_qty;

      if (d.mode === "add_prepared") {
        nextPrepared += d.preparedQty ?? 0;
      } else if (d.mode === "add_wasted") {
        nextWasted += d.wastedQty ?? 0;
      } else {
        if (d.preparedQty !== undefined) nextPrepared = d.preparedQty;
        if (d.wastedQty !== undefined) nextWasted = d.wastedQty;
      }

      const committed = row.reserved_qty + row.sold_qty + nextWasted;
      if (nextPrepared < committed) {
        return {
          error: `Prepared count (${nextPrepared}) cannot be less than Sold (${row.sold_qty}) + Reserved (${row.reserved_qty}) + Wasted (${nextWasted}) = ${committed}.`,
          status: 409 as const,
        };
      }

      await tx
        .update(schema.dailyBiryaniStock)
        .set({
          preparedQty: nextPrepared,
          wastedQty: nextWasted,
          unitCostSnapshot:
            unitCostSnapshot !== null ? unitCostSnapshot.toFixed(2) : null,
          notes: d.notes !== undefined ? d.notes : row.notes,
        })
        .where(
          and(
            eq(schema.dailyBiryaniStock.businessDate, businessDate),
            eq(schema.dailyBiryaniStock.productId, d.productId),
          ),
        );

      const calc = computeAvailableBiryani({
        preparedQty: nextPrepared,
        reservedQty: row.reserved_qty,
        soldQty: row.sold_qty,
        wastedQty: nextWasted,
      });

      if (nextPrepared > 0 && calc.availableQty <= 5) {
        await tx.insert(schema.notifications).values({
          type: "low_biryani_stock",
          severity: calc.availableQty === 0 ? "critical" : "warning",
          title: `Low biryani stock: ${product.nameEn}`,
          message: `Only ${calc.availableQty} portion(s) left for ${businessDate}.`,
          linkUrl: "/admin/inventory",
        });
      }

      if (nextPrepared >= 10 && calc.wastagePercent > 10) {
        await tx.insert(schema.notifications).values({
          type: "excessive_wastage",
          severity: "warning",
          title: `High wastage: ${product.nameEn} (${calc.wastagePercent}%)`,
          message: `${nextWasted} of ${nextPrepared} portions wasted on ${businessDate}.`,
          linkUrl: "/admin/inventory",
        });
      }

      return {
        ok: true as const,
        preparedQty: nextPrepared,
        wastedQty: nextWasted,
        ...calc,
      };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await recordAuditLog({
      user: auth.user,
      action: "daily_stock.updated",
      entityType: "daily_biryani_stock",
      entityId: `${businessDate}:${d.productId}`,
      afterData: {
        mode: d.mode,
        preparedQty: result.preparedQty,
        wastedQty: result.wastedQty,
        availableQty: result.availableQty,
      },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(result);
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}
