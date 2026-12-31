import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { computeRecipeCost } from "@/lib/costing";
import { describeDbError } from "@/lib/db-errors";
import { getIstDateString } from "@/lib/ist";
import { getClientIp } from "@/lib/rate-limit";

const putRecipeSchema = z.object({
  batchPortions: z.coerce.number().int().min(1).max(10000).default(1),
  gasCostPerBatch: z.coerce.number().min(0).max(100000).default(0),
  packagingCostPerPortion: z.coerce.number().min(0).max(10000).default(0),
  labourCostPerBatch: z.coerce.number().min(0).max(100000).default(0),
  targetMarginPercent: z.coerce.number().min(0).max(90).default(35),
  notes: z.string().trim().max(1000).optional().nullable(),
  items: z
    .array(
      z.object({
        ingredientId: z.coerce.number().int().positive(),
        quantityPerBatch: z.coerce.number().positive().max(100000),
      }),
    )
    .max(50),
});

export async function PUT(
  req: Request,
  context: { params: Promise<{ productId: string }> },
) {
  const auth = await requireAdminApi("recipes:manage");
  if (!auth.ok) return auth.response;

  const { productId: rawId } = await context.params;
  const productId = Number(rawId);
  if (!Number.isInteger(productId) || productId <= 0) {
    return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = putRecipeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation error" },
      { status: 400 },
    );
  }

  const d = parsed.data;

  // Deduplicate ingredient rows by summing quantities
  const dedup = new Map<number, number>();
  for (const item of d.items) {
    dedup.set(
      item.ingredientId,
      (dedup.get(item.ingredientId) ?? 0) + item.quantityPerBatch,
    );
  }

  try {
    const db = getDb();
    const result = await db.transaction(async (tx) => {
      const [product] = await tx
        .select()
        .from(schema.products)
        .where(eq(schema.products.id, productId))
        .limit(1);

      if (!product) return { error: "Product not found", status: 404 as const };

      const [existing] = await tx
        .select()
        .from(schema.recipes)
        .where(eq(schema.recipes.productId, productId))
        .limit(1);

      let recipeId: number;
      if (existing) {
        recipeId = existing.id;
        await tx
          .update(schema.recipes)
          .set({
            batchPortions: d.batchPortions,
            gasCostPerBatch: d.gasCostPerBatch.toFixed(2),
            packagingCostPerPortion: d.packagingCostPerPortion.toFixed(2),
            labourCostPerBatch: d.labourCostPerBatch.toFixed(2),
            targetMarginPercent: d.targetMarginPercent.toFixed(2),
            notes: d.notes || null,
          })
          .where(eq(schema.recipes.id, recipeId));
        await tx
          .delete(schema.recipeItems)
          .where(eq(schema.recipeItems.recipeId, recipeId));
      } else {
        const [ins] = await tx
          .insert(schema.recipes)
          .values({
            productId,
            batchPortions: d.batchPortions,
            gasCostPerBatch: d.gasCostPerBatch.toFixed(2),
            packagingCostPerPortion: d.packagingCostPerPortion.toFixed(2),
            labourCostPerBatch: d.labourCostPerBatch.toFixed(2),
            targetMarginPercent: d.targetMarginPercent.toFixed(2),
            notes: d.notes || null,
          })
          .returning({ id: schema.recipes.id });
        recipeId = ins.id;
      }

      if (dedup.size > 0) {
        await tx.insert(schema.recipeItems).values(
          [...dedup.entries()].map(([ingredientId, qty]) => ({
            recipeId,
            ingredientId,
            quantityPerBatch: qty.toFixed(3),
          })),
        );
      }

      const ingRows = await tx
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
        .where(eq(schema.recipeItems.recipeId, recipeId));

      const costing = computeRecipeCost({
        batchPortions: d.batchPortions,
        gasCostPerBatch: d.gasCostPerBatch,
        packagingCostPerPortion: d.packagingCostPerPortion,
        labourCostPerBatch: d.labourCostPerBatch,
        targetMarginPercent: d.targetMarginPercent,
        sellingPrice: Number(product.offerPrice ?? product.price),
        items: ingRows.map((i) => ({
          ingredientId: i.ingredientId,
          name: i.name,
          quantityPerBatch: Number(i.quantityPerBatch),
          unitCost: Number(i.unitCost),
        })),
      });

      // Keep today's daily biryani stock unit cost snapshot synced
      await tx
        .update(schema.dailyBiryaniStock)
        .set({ unitCostSnapshot: costing.totalCostPerPortion.toFixed(2) })
        .where(
          and(
            eq(schema.dailyBiryaniStock.businessDate, getIstDateString()),
            eq(schema.dailyBiryaniStock.productId, productId),
          ),
        );

      return { ok: true as const, recipeId, costing };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await recordAuditLog({
      user: auth.user,
      action: "recipe.saved",
      entityType: "recipe",
      entityId: productId,
      afterData: {
        batchPortions: d.batchPortions,
        totalCostPerPortion: result.costing.totalCostPerPortion,
        profitPerPortion: result.costing.actualProfitPerPortion,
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
