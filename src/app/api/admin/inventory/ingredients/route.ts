import { asc, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { describeDbError } from "@/lib/db-errors";
import { getIstDateString, shiftIstDate } from "@/lib/ist";
import { getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const createIngredientSchema = z.object({
  name: z.string().trim().min(1, "Enter ingredient name").max(140),
  category: z.string().trim().min(1).max(64).default("other"),
  unit: z.string().trim().min(1).max(24).default("kg"),
  openingStock: z.coerce.number().min(0).max(1000000).default(0),
  lowStockThreshold: z.coerce.number().min(0).max(1000000).default(0),
  unitCost: z.coerce.number().min(0).max(1000000).default(0),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
});

export async function GET() {
  const auth = await requireAdminApi("inventory:manage");
  if (!auth.ok) return auth.response;

  try {
    const db = getDb();
    const today = getIstDateString();
    const expiryWarnDate = shiftIstDate(today, 3);

    const rows = await db
      .select()
      .from(schema.ingredients)
      .where(eq(schema.ingredients.isActive, true))
      .orderBy(asc(schema.ingredients.name));

    const recentMovements = await db
      .select({
        id: schema.ingredientMovements.id,
        ingredientId: schema.ingredientMovements.ingredientId,
        ingredientName: schema.ingredients.name,
        unit: schema.ingredients.unit,
        movementType: schema.ingredientMovements.movementType,
        quantity: schema.ingredientMovements.quantity,
        unitCost: schema.ingredientMovements.unitCost,
        businessDate: schema.ingredientMovements.businessDate,
        notes: schema.ingredientMovements.notes,
        createdAt: schema.ingredientMovements.createdAt,
      })
      .from(schema.ingredientMovements)
      .innerJoin(
        schema.ingredients,
        eq(schema.ingredientMovements.ingredientId, schema.ingredients.id),
      )
      .orderBy(desc(schema.ingredientMovements.id))
      .limit(35);

    const movTotals = new Map<
      number,
      { purchased: number; used: number; wasted: number }
    >();
    for (const m of recentMovements) {
      if (m.businessDate !== today) continue;
      const e = movTotals.get(m.ingredientId) ?? {
        purchased: 0,
        used: 0,
        wasted: 0,
      };
      const q = Number(m.quantity);
      if (m.movementType === "purchase") e.purchased += q;
      if (m.movementType === "used") e.used += q;
      if (m.movementType === "wasted") e.wasted += q;
      movTotals.set(m.ingredientId, e);
    }

    const ingredients = rows.map((r) => {
      const currentStock = Number(r.currentStock);
      const lowStockThreshold = Number(r.lowStockThreshold);
      const todayMov = movTotals.get(r.id) ?? {
        purchased: 0,
        used: 0,
        wasted: 0,
      };
      return {
        ...r,
        openingStock: Number(r.openingStock),
        currentStock,
        lowStockThreshold,
        unitCost: Number(r.unitCost),
        isLowStock: currentStock <= lowStockThreshold,
        isExpiringSoon: Boolean(r.expiryDate && r.expiryDate <= expiryWarnDate),
        todayPurchased: todayMov.purchased,
        todayUsed: todayMov.used,
        todayWasted: todayMov.wasted,
      };
    });

    return NextResponse.json({
      ingredients,
      movements: recentMovements.map((m) => ({
        ...m,
        quantity: Number(m.quantity),
        unitCost: m.unitCost !== null ? Number(m.unitCost) : null,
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

  const parsed = createIngredientSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation error" },
      { status: 400 },
    );
  }

  const d = parsed.data;

  try {
    const db = getDb();
    const existing = await db
      .select({ id: schema.ingredients.id })
      .from(schema.ingredients)
      .where(eq(schema.ingredients.name, d.name))
      .limit(1);

    if (existing.length) {
      return NextResponse.json(
        { error: "An ingredient with this name already exists." },
        { status: 409 },
      );
    }

    const newId = await db.transaction(async (tx) => {
      const [res] = await tx
        .insert(schema.ingredients)
        .values({
          name: d.name,
          category: d.category,
          unit: d.unit,
          openingStock: d.openingStock.toFixed(3),
          currentStock: d.openingStock.toFixed(3),
          lowStockThreshold: d.lowStockThreshold.toFixed(3),
          unitCost: d.unitCost.toFixed(2),
          expiryDate: d.expiryDate || null,
          isActive: true,
        })
        .returning({ id: schema.ingredients.id });
      const id = res.id;
      if (d.openingStock > 0) {
        await tx.insert(schema.ingredientMovements).values({
          ingredientId: id,
          movementType: "opening",
          quantity: d.openingStock.toFixed(3),
          unitCost: d.unitCost.toFixed(2),
          businessDate: getIstDateString(),
          notes: "Initial opening stock",
          createdByUserId: auth.user.id,
        });
      }
      return id;
    });

    await recordAuditLog({
      user: auth.user,
      action: "ingredient.created",
      entityType: "ingredient",
      entityId: newId,
      afterData: { name: d.name, unit: d.unit, openingStock: d.openingStock },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ id: newId }, { status: 201 });
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}
