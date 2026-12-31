import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { requireAdminApi } from "@/lib/auth";
import { computeRecipeCost } from "@/lib/costing";
import { describeDbError } from "@/lib/db-errors";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi("recipes:manage");
  if (!auth.ok) return auth.response;

  try {
    const db = getDb();
    const products = await db
      .select({
        id: schema.products.id,
        nameEn: schema.products.nameEn,
        nameMl: schema.products.nameMl,
        price: schema.products.price,
        offerPrice: schema.products.offerPrice,
      })
      .from(schema.products)
      .where(eq(schema.products.isEnabled, true))
      .orderBy(asc(schema.products.sortOrder), asc(schema.products.nameEn));

    const ingredients = await db
      .select({
        id: schema.ingredients.id,
        name: schema.ingredients.name,
        unit: schema.ingredients.unit,
        unitCost: schema.ingredients.unitCost,
      })
      .from(schema.ingredients)
      .where(eq(schema.ingredients.isActive, true))
      .orderBy(asc(schema.ingredients.name));

    const recipes = await db.select().from(schema.recipes);
    const allItems = await db
      .select({
        recipeId: schema.recipeItems.recipeId,
        ingredientId: schema.recipeItems.ingredientId,
        quantityPerBatch: schema.recipeItems.quantityPerBatch,
        name: schema.ingredients.name,
        unit: schema.ingredients.unit,
        unitCost: schema.ingredients.unitCost,
      })
      .from(schema.recipeItems)
      .innerJoin(
        schema.ingredients,
        eq(schema.recipeItems.ingredientId, schema.ingredients.id),
      );

    const recipeMap = new Map(recipes.map((r) => [r.productId, r]));

    const result = products.map((p) => {
      const sellingPrice = Number(p.offerPrice ?? p.price);
      const r = recipeMap.get(p.id);
      const rItems = r
        ? allItems
            .filter((i) => i.recipeId === r.id)
            .map((i) => ({
              ingredientId: i.ingredientId,
              name: i.name,
              unit: i.unit,
              quantityPerBatch: Number(i.quantityPerBatch),
              unitCost: Number(i.unitCost),
            }))
        : [];

      const recipeObj = {
        batchPortions: r?.batchPortions ?? 1,
        gasCostPerBatch: Number(r?.gasCostPerBatch ?? 0),
        packagingCostPerPortion: Number(r?.packagingCostPerPortion ?? 0),
        labourCostPerBatch: Number(r?.labourCostPerBatch ?? 0),
        targetMarginPercent: Number(r?.targetMarginPercent ?? 35),
        notes: r?.notes ?? "",
        items: rItems,
      };

      return {
        productId: p.id,
        nameEn: p.nameEn,
        nameMl: p.nameMl,
        sellingPrice,
        hasRecipe: Boolean(r),
        recipe: recipeObj,
        costing: computeRecipeCost({
          ...recipeObj,
          sellingPrice,
        }),
      };
    });

    return NextResponse.json({
      products: result,
      ingredients: ingredients.map((i) => ({
        ...i,
        unitCost: Number(i.unitCost),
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
