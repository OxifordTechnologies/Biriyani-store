import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { describeDbError } from "@/lib/db-errors";
import { getClientIp } from "@/lib/rate-limit";

const patchExpenseSchema = z.object({
  businessDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  expenseTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  itemName: z.string().trim().min(1).max(160).optional(),
  category: z.enum(EXPENSE_CATEGORIES).optional(),
  quantity: z.coerce.number().positive().max(100000).optional(),
  unit: z.string().trim().min(1).max(24).optional(),
  unitPrice: z.coerce.number().min(0).max(10000000).optional(),
  totalAmount: z.coerce.number().min(0).max(10000000).optional(),
  supplierName: z.string().trim().max(140).nullable().optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi("expenses:manage");
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const expenseId = Number(rawId);
  if (!Number.isInteger(expenseId) || expenseId <= 0) {
    return NextResponse.json({ error: "Invalid expense ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = patchExpenseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation error" },
      { status: 400 },
    );
  }

  try {
    const db = getDb();
    const [before] = await db
      .select()
      .from(schema.expenses)
      .where(eq(schema.expenses.id, expenseId))
      .limit(1);

    if (!before || before.isDeleted) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    const d = parsed.data;
    const nextQty = d.quantity ?? Number(before.quantity);
    const nextUnitPrice = d.unitPrice ?? Number(before.unitPrice);
    const nextTotal =
      d.totalAmount !== undefined
        ? d.totalAmount
        : Math.round(nextQty * nextUnitPrice * 100) / 100;

    await db
      .update(schema.expenses)
      .set({
        businessDate: d.businessDate ?? before.businessDate,
        expenseTime: d.expenseTime ?? before.expenseTime,
        itemName: d.itemName ?? before.itemName,
        category: d.category ?? before.category,
        quantity: nextQty.toFixed(3),
        unit: d.unit ?? before.unit,
        unitPrice: nextUnitPrice.toFixed(2),
        totalAmount: nextTotal.toFixed(2),
        supplierName:
          d.supplierName !== undefined ? d.supplierName : before.supplierName,
        paymentMethod: d.paymentMethod ?? before.paymentMethod,
        notes: d.notes !== undefined ? d.notes : before.notes,
      })
      .where(eq(schema.expenses.id, expenseId));

    await recordAuditLog({
      user: auth.user,
      action: "expense.updated",
      entityType: "expense",
      entityId: expenseId,
      beforeData: {
        itemName: before.itemName,
        totalAmount: Number(before.totalAmount),
      },
      afterData: {
        itemName: d.itemName ?? before.itemName,
        totalAmount: nextTotal,
      },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ ok: true, totalAmount: nextTotal });
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi("expenses:manage");
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const expenseId = Number(rawId);
  if (!Number.isInteger(expenseId) || expenseId <= 0) {
    return NextResponse.json({ error: "Invalid expense ID" }, { status: 400 });
  }

  try {
    const db = getDb();
    const [before] = await db
      .select()
      .from(schema.expenses)
      .where(eq(schema.expenses.id, expenseId))
      .limit(1);

    if (!before || before.isDeleted) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    await db
      .update(schema.expenses)
      .set({ isDeleted: true })
      .where(eq(schema.expenses.id, expenseId));

    await recordAuditLog({
      user: auth.user,
      action: "expense.deleted",
      entityType: "expense",
      entityId: expenseId,
      beforeData: {
        businessDate: before.businessDate,
        itemName: before.itemName,
        totalAmount: Number(before.totalAmount),
      },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}
