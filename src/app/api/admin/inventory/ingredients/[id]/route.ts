import { eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { extractRows, getDb, schema } from "@/db";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { describeDbError } from "@/lib/db-errors";
import { getIstDateString } from "@/lib/ist";
import { getClientIp } from "@/lib/rate-limit";

const patchSchema = z.object({
  // Metadata updates
  name: z.string().trim().min(1).max(140).optional(),
  unit: z.string().trim().min(1).max(24).optional(),
  lowStockThreshold: z.coerce.number().min(0).max(1000000).optional(),
  unitCost: z.coerce.number().min(0).max(1000000).optional(),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  // Optional atomic stock movement
  movementType: z.enum(["purchase", "used", "wasted", "adjustment"]).optional(),
  quantity: z.coerce.number().min(0).max(1000000).optional(),
  businessDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi("inventory:manage");
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const ingredientId = Number(rawId);
  if (!Number.isInteger(ingredientId) || ingredientId <= 0) {
    return NextResponse.json({ error: "Invalid ingredient ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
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
      const lockedRaw = await tx.execute(
        sql`SELECT id, name, unit, current_stock, low_stock_threshold, unit_cost, expiry_date FROM ingredients WHERE id = ${ingredientId} FOR UPDATE`,
      );
      const rows = extractRows<{
        id: number;
        name: string;
        unit: string;
        current_stock: string;
        low_stock_threshold: string;
        unit_cost: string;
        expiry_date: string | null;
      }>(lockedRaw);
      const row = rows[0];

      if (!row) {
        return { error: "Ingredient not found", status: 404 as const };
      }

      const prevStock = Number(row.current_stock);
      let nextStock = prevStock;

      if (d.movementType && d.quantity !== undefined) {
        if (d.movementType === "purchase") {
          nextStock = prevStock + d.quantity;
        } else if (d.movementType === "used" || d.movementType === "wasted") {
          if (prevStock - d.quantity < 0) {
            return {
              error: `Insufficient stock for ${row.name}. Remaining: ${prevStock} ${row.unit}.`,
              status: 409 as const,
            };
          }
          nextStock = prevStock - d.quantity;
        } else if (d.movementType === "adjustment") {
          nextStock = d.quantity;
        }

        await tx.insert(schema.ingredientMovements).values({
          ingredientId,
          movementType: d.movementType,
          quantity: d.quantity.toFixed(3),
          unitCost: (d.unitCost ?? Number(row.unit_cost)).toFixed(2),
          businessDate: d.businessDate ?? getIstDateString(),
          notes: d.notes || null,
          createdByUserId: auth.user.id,
        });
      }

      const nextThreshold =
        d.lowStockThreshold ?? Number(row.low_stock_threshold);

      await tx
        .update(schema.ingredients)
        .set({
          name: d.name ?? row.name,
          unit: d.unit ?? row.unit,
          currentStock: nextStock.toFixed(3),
          lowStockThreshold: nextThreshold.toFixed(3),
          unitCost: (d.unitCost ?? Number(row.unit_cost)).toFixed(2),
          expiryDate: d.expiryDate !== undefined ? d.expiryDate : row.expiry_date,
        })
        .where(eq(schema.ingredients.id, ingredientId));

      if (nextStock <= nextThreshold && prevStock > nextThreshold) {
        await tx.insert(schema.notifications).values({
          type: "low_ingredient_stock",
          severity: "warning",
          title: `Low stock: ${d.name ?? row.name}`,
          message: `Only ${nextStock.toFixed(2)} ${d.unit ?? row.unit} left (limit: ${nextThreshold}).`,
          linkUrl: "/admin/inventory",
        });
      }

      return { ok: true as const, prevStock, nextStock, name: d.name ?? row.name };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await recordAuditLog({
      user: auth.user,
      action: d.movementType ? `ingredient.${d.movementType}` : "ingredient.updated",
      entityType: "ingredient",
      entityId: ingredientId,
      beforeData: { currentStock: result.prevStock },
      afterData: { currentStock: result.nextStock, movement: d.movementType },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ ok: true, currentStock: result.nextStock });
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}
