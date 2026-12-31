import { and, between, desc, eq, gte, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { extractRows, getDb, schema } from "@/db";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { detectRisingPrices } from "@/lib/costing";
import { describeDbError } from "@/lib/db-errors";
import {
  getDateRangePreset,
  getIstDateString,
  getIstTimeString,
  shiftIstDate,
} from "@/lib/ist";
import { getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const createExpenseSchema = z.object({
  businessDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  expenseTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  itemName: z.string().trim().min(1, "Enter item name").max(160),
  category: z.enum(EXPENSE_CATEGORIES),
  quantity: z.coerce.number().positive("Quantity must be greater than 0").max(100000),
  unit: z.string().trim().min(1).max(24).default("unit"),
  unitPrice: z.coerce.number().min(0, "Price cannot be negative").max(10000000),
  totalAmount: z.coerce.number().min(0).max(10000000).optional(),
  supplierName: z.string().trim().max(140).optional().nullable(),
  ingredientId: z.coerce.number().int().positive().optional().nullable(),
  addToInventory: z.boolean().optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).default("cash"),
  receiptUrl: z.string().trim().max(255).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export async function GET(req: Request) {
  const auth = await requireAdminApi("expenses:view");
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const range = getDateRangePreset(
    url.searchParams.get("range"),
    url.searchParams.get("from"),
    url.searchParams.get("to"),
  );
  const category = url.searchParams.get("category");
  const paymentMethod = url.searchParams.get("paymentMethod");
  const supplier = url.searchParams.get("supplier")?.trim().toLowerCase() ?? "";
  const search = url.searchParams.get("search")?.trim().toLowerCase() ?? "";

  try {
    const db = getDb();
    const conditions = [
      between(schema.expenses.businessDate, range.from, range.to),
      eq(schema.expenses.isDeleted, false),
    ];

    if (
      category &&
      category !== "all" &&
      (EXPENSE_CATEGORIES as readonly string[]).includes(category)
    ) {
      conditions.push(
        eq(schema.expenses.category, category as (typeof EXPENSE_CATEGORIES)[number]),
      );
    }

    if (
      paymentMethod &&
      paymentMethod !== "all" &&
      (PAYMENT_METHODS as readonly string[]).includes(paymentMethod)
    ) {
      conditions.push(
        eq(
          schema.expenses.paymentMethod,
          paymentMethod as (typeof PAYMENT_METHODS)[number],
        ),
      );
    }

    const rawRows = await db
      .select()
      .from(schema.expenses)
      .where(and(...conditions))
      .orderBy(
        desc(schema.expenses.businessDate),
        desc(schema.expenses.expenseTime),
        desc(schema.expenses.id),
      );

    const rows = rawRows
      .filter((r) => {
        if (supplier && !(r.supplierName ?? "").toLowerCase().includes(supplier)) {
          return false;
        }
        if (search) {
          const hay = `${r.itemName} ${r.supplierName ?? ""} ${r.notes ?? ""} ${r.category}`.toLowerCase();
          return hay.includes(search);
        }
        return true;
      })
      .map((r) => ({
        ...r,
        quantity: Number(r.quantity),
        unitPrice: Number(r.unitPrice),
        totalAmount: Number(r.totalAmount),
      }));

    // Aggregations for filtered period
    let totalAmount = 0;
    const byCategoryMap = new Map<string, { total: number; count: number }>();
    const byPaymentMap = new Map<string, { total: number; count: number }>();
    for (const r of rows) {
      totalAmount += r.totalAmount;
      const cEntry = byCategoryMap.get(r.category) ?? { total: 0, count: 0 };
      cEntry.total += r.totalAmount;
      cEntry.count += 1;
      byCategoryMap.set(r.category, cEntry);

      const pEntry = byPaymentMap.get(r.paymentMethod) ?? { total: 0, count: 0 };
      pEntry.total += r.totalAmount;
      pEntry.count += 1;
      byPaymentMap.set(r.paymentMethod, pEntry);
    }

    // Supplier history & 60-day price trend analysis
    const trendStart = shiftIstDate(getIstDateString(), -60);
    const historyRows = await db
      .select({
        itemName: schema.expenses.itemName,
        unit: schema.expenses.unit,
        category: schema.expenses.category,
        businessDate: schema.expenses.businessDate,
        unitPrice: schema.expenses.unitPrice,
        totalAmount: schema.expenses.totalAmount,
        supplierName: schema.expenses.supplierName,
      })
      .from(schema.expenses)
      .where(
        and(
          gte(schema.expenses.businessDate, trendStart),
          eq(schema.expenses.isDeleted, false),
        ),
      );

    const supplierMap = new Map<
      string,
      { supplierName: string; totalSpent: number; entryCount: number; lastPurchaseDate: string }
    >();
    for (const h of historyRows) {
      if (!h.supplierName) continue;
      const key = h.supplierName.trim().toLowerCase();
      const prev = supplierMap.get(key) ?? {
        supplierName: h.supplierName.trim(),
        totalSpent: 0,
        entryCount: 0,
        lastPurchaseDate: h.businessDate,
      };
      prev.totalSpent += Number(h.totalAmount);
      prev.entryCount += 1;
      if (h.businessDate > prev.lastPurchaseDate) {
        prev.lastPurchaseDate = h.businessDate;
      }
      supplierMap.set(key, prev);
    }

    const priceTrends = detectRisingPrices(
      historyRows.map((h) => ({
        itemName: h.itemName,
        unit: h.unit,
        category: h.category,
        businessDate: h.businessDate,
        unitPrice: Number(h.unitPrice),
      })),
    );

    const ingredientsList = await db
      .select({
        id: schema.ingredients.id,
        name: schema.ingredients.name,
        unit: schema.ingredients.unit,
        unitCost: schema.ingredients.unitCost,
      })
      .from(schema.ingredients)
      .where(eq(schema.ingredients.isActive, true));

    return NextResponse.json({
      range,
      expenses: rows,
      summary: {
        totalAmount: Math.round(totalAmount * 100) / 100,
        count: rows.length,
        averageAmount:
          rows.length > 0 ? Math.round((totalAmount / rows.length) * 100) / 100 : 0,
        byCategory: [...byCategoryMap.entries()]
          .map(([cat, v]) => ({ category: cat, ...v }))
          .sort((a, b) => b.total - a.total),
        byPaymentMethod: [...byPaymentMap.entries()].map(([method, v]) => ({
          method,
          ...v,
        })),
      },
      suppliers: [...supplierMap.values()].sort((a, b) => b.totalSpent - a.totalSpent),
      priceTrends,
      ingredients: ingredientsList.map((i) => ({ ...i, unitCost: Number(i.unitCost) })),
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
  const auth = await requireAdminApi("expenses:manage");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createExpenseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation error" },
      { status: 400 },
    );
  }

  const d = parsed.data;
  const businessDate = d.businessDate ?? getIstDateString();
  const expenseTime = d.expenseTime ?? getIstTimeString();
  const computedTotal = Math.round(d.quantity * d.unitPrice * 100) / 100;
  const totalAmount =
    d.totalAmount !== undefined && d.totalAmount > 0 ? d.totalAmount : computedTotal;

  // Allow safe internal receipt URLs only
  const safeReceiptUrl =
    d.receiptUrl && /^\/uploads\/receipts\/[a-zA-Z0-9._-]+$/.test(d.receiptUrl)
      ? d.receiptUrl
      : null;

  try {
    const db = getDb();

    const createdId = await db.transaction(async (tx) => {
      let supplierId: number | null = null;
      const trimmedSupplier = d.supplierName?.trim() || null;

      if (trimmedSupplier) {
        const [existingSupplier] = await tx
          .select({ id: schema.suppliers.id })
          .from(schema.suppliers)
          .where(sql`LOWER(${schema.suppliers.name}) = ${trimmedSupplier.toLowerCase()}`)
          .limit(1);

        if (existingSupplier) {
          supplierId = existingSupplier.id;
        } else {
          const [supRes] = await tx
            .insert(schema.suppliers)
            .values({
              name: trimmedSupplier,
            })
            .returning({ id: schema.suppliers.id });
          supplierId = supRes.id;
        }
      }

      // Check prior average unit price for spike alert (≥ 15%) — skip lump-sum "bill" entries
      const priorRows =
        d.unit.trim().toLowerCase() === "bill"
          ? []
          : await tx
              .select({ unitPrice: schema.expenses.unitPrice })
              .from(schema.expenses)
              .where(
                and(
                  sql`LOWER(${schema.expenses.itemName}) = ${d.itemName.toLowerCase()}`,
                  sql`LOWER(${schema.expenses.unit}) = ${d.unit.trim().toLowerCase()}`,
                  eq(schema.expenses.isDeleted, false),
                ),
              );

      const [expRes] = await tx
        .insert(schema.expenses)
        .values({
          businessDate,
          expenseTime,
          itemName: d.itemName,
          category: d.category,
          ingredientId: d.ingredientId ?? null,
          supplierId,
          supplierName: trimmedSupplier,
          quantity: d.quantity.toFixed(3),
          unit: d.unit,
          unitPrice: d.unitPrice.toFixed(2),
          totalAmount: totalAmount.toFixed(2),
          paymentMethod: d.paymentMethod,
          receiptUrl: safeReceiptUrl,
          notes: d.notes || null,
          createdByUserId: auth.user.id,
        })
        .returning({ id: schema.expenses.id });

      const expenseId = expRes.id;

      // Optional link: atomically add purchased quantity to ingredient inventory
      if (d.ingredientId && d.addToInventory) {
        const locked = await tx.execute(
          sql`SELECT id, current_stock FROM ingredients WHERE id = ${d.ingredientId} FOR UPDATE`,
        );
        const ingRows = extractRows<{ id: number; current_stock: string }>(locked);
        const ing = ingRows[0];
        if (ing) {
          const nextStock = Number(ing.current_stock) + d.quantity;
          await tx
            .update(schema.ingredients)
            .set({
              currentStock: nextStock.toFixed(3),
              unitCost: d.unitPrice.toFixed(2),
            })
            .where(eq(schema.ingredients.id, d.ingredientId));

          await tx.insert(schema.ingredientMovements).values({
            ingredientId: d.ingredientId,
            movementType: "purchase",
            quantity: d.quantity.toFixed(3),
            unitCost: d.unitPrice.toFixed(2),
            businessDate,
            referenceType: "expense",
            referenceId: expenseId,
            notes: `Purchased from ${trimmedSupplier || "supplier"}`,
            createdByUserId: auth.user.id,
          });
        }
      }

      if (priorRows.length > 0 && d.unitPrice > 0) {
        const avg =
          priorRows.reduce((s, r) => s + Number(r.unitPrice), 0) / priorRows.length;
        if (avg > 0 && (d.unitPrice - avg) / avg >= 0.15) {
          const pct = Math.round(((d.unitPrice - avg) / avg) * 100);
          await tx.insert(schema.notifications).values({
            type: "expense_spike",
            severity: "warning",
            title: `Price jump: ${d.itemName} (+${pct}%)`,
            message: `New unit price ₹${d.unitPrice.toFixed(2)}/${d.unit} vs previous avg ₹${avg.toFixed(2)}/${d.unit}.`,
            linkUrl: "/admin/expenses",
          });
        }
      }

      return expenseId;
    });

    await recordAuditLog({
      user: auth.user,
      action: "expense.created",
      entityType: "expense",
      entityId: createdId,
      afterData: {
        businessDate,
        itemName: d.itemName,
        category: d.category,
        quantity: d.quantity,
        unitPrice: d.unitPrice,
        totalAmount,
      },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ id: createdId, totalAmount }, { status: 201 });
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}
