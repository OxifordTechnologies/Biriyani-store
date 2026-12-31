import { and, between, count, desc, eq, gte, lte, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { requireAdminApi } from "@/lib/auth";
import { describeDbError } from "@/lib/db-errors";
import {
  getDateRangePreset,
  getIstDateString,
  shiftIstDate,
} from "@/lib/ist";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminApi("dashboard:view");
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const range = getDateRangePreset(
    url.searchParams.get("range"),
    url.searchParams.get("from"),
    url.searchParams.get("to"),
  );

  const todayIst = getIstDateString();
  const weekAgo = shiftIstDate(todayIst, -6);
  const monthAgo = shiftIstDate(todayIst, -29);

  try {
    const db = getDb();

    // 1. Sales records in selected range (non-voided)
    const [salesAgg] = await db
      .select({
        revenue: sql<string>`COALESCE(SUM(${schema.salesRecords.totalAmount}), 0)`,
        costEstimate: sql<string>`COALESCE(SUM(${schema.salesRecords.costEstimate}), 0)`,
        withCostCount: sql<number>`SUM(CASE WHEN ${schema.salesRecords.costEstimate} IS NOT NULL THEN 1 ELSE 0 END)`,
        totalSalesRows: count(),
      })
      .from(schema.salesRecords)
      .where(
        and(
          between(schema.salesRecords.businessDate, range.from, range.to),
          eq(schema.salesRecords.isVoided, false),
        ),
      );

    // 2. Biryanis sold in range (from sales_records joined to products where isBiryaniItem = true, or fallback to productName contains biriyani)
    const [biryaniAgg] = await db
      .select({
        qty: sql<number>`COALESCE(SUM(${schema.salesRecords.quantity}), 0)`,
      })
      .from(schema.salesRecords)
      .leftJoin(
        schema.products,
        eq(schema.salesRecords.productId, schema.products.id),
      )
      .where(
        and(
          between(schema.salesRecords.businessDate, range.from, range.to),
          eq(schema.salesRecords.isVoided, false),
          sql`(${schema.products.isBiryaniItem} = true OR LOWER(${schema.salesRecords.productName}) LIKE '%biriyani%' OR LOWER(${schema.salesRecords.productName}) LIKE '%biryani%')`,
        ),
      );

    // 3. Expenses in selected range
    const [expenseAgg] = await db
      .select({
        total: sql<string>`COALESCE(SUM(${schema.expenses.totalAmount}), 0)`,
      })
      .from(schema.expenses)
      .where(
        and(
          between(schema.expenses.businessDate, range.from, range.to),
          eq(schema.expenses.isDeleted, false),
        ),
      );

    // 4. Orders breakdown in range
    const orderStatusRows = await db
      .select({
        status: schema.orders.status,
        cnt: count(),
      })
      .from(schema.orders)
      .where(between(schema.orders.businessDate, range.from, range.to))
      .groupBy(schema.orders.status);

    const statusMap: Record<string, number> = {};
    let totalOrders = 0;
    for (const r of orderStatusRows) {
      const n = Number(r.cnt);
      statusMap[r.status] = n;
      totalOrders += n;
    }

    const pendingOrders =
      (statusMap.pending ?? 0) +
      (statusMap.confirmed ?? 0) +
      (statusMap.preparing ?? 0) +
      (statusMap.ready ?? 0) +
      (statusMap.out_for_delivery ?? 0);
    const completedOrders = statusMap.delivered ?? 0;
    const cancelledOrders = statusMap.cancelled ?? 0;

    // 5. Total customers (all-time)
    const [custAgg] = await db
      .select({ total: count() })
      .from(schema.customers);

    // 6. Low-stock ingredients
    const [lowStockAgg] = await db
      .select({ total: count() })
      .from(schema.ingredients)
      .where(
        and(
          eq(schema.ingredients.isActive, true),
          lte(schema.ingredients.currentStock, schema.ingredients.lowStockThreshold),
        ),
      );

    // 7. Best-selling item in selected range
    const bestRows = await db
      .select({
        productName: schema.salesRecords.productName,
        qty: sql<number>`COALESCE(SUM(${schema.salesRecords.quantity}), 0)`,
        revenue: sql<string>`COALESCE(SUM(${schema.salesRecords.totalAmount}), 0)`,
      })
      .from(schema.salesRecords)
      .where(
        and(
          between(schema.salesRecords.businessDate, range.from, range.to),
          eq(schema.salesRecords.isVoided, false),
        ),
      )
      .groupBy(schema.salesRecords.productName)
      .orderBy(desc(sql`SUM(${schema.salesRecords.quantity})`))
      .limit(1);

    // 8. Current available biryani quantity (today IST)
    const [stockAgg] = await db
      .select({
        prepared: sql<number>`COALESCE(SUM(${schema.dailyBiryaniStock.preparedQty}), 0)`,
        reserved: sql<number>`COALESCE(SUM(${schema.dailyBiryaniStock.reservedQty}), 0)`,
        sold: sql<number>`COALESCE(SUM(${schema.dailyBiryaniStock.soldQty}), 0)`,
        wasted: sql<number>`COALESCE(SUM(${schema.dailyBiryaniStock.wastedQty}), 0)`,
      })
      .from(schema.dailyBiryaniStock)
      .where(eq(schema.dailyBiryaniStock.businessDate, todayIst));

    const availableBiryaniQty = Math.max(
      0,
      Number(stockAgg?.prepared ?? 0) -
        Number(stockAgg?.reserved ?? 0) -
        Number(stockAgg?.sold ?? 0) -
        Number(stockAgg?.wasted ?? 0),
    );

    // 9. Weekly (7-day) & Monthly (30-day) performance chart series
    const salesByDay = await db
      .select({
        date: schema.salesRecords.businessDate,
        total: sql<string>`COALESCE(SUM(${schema.salesRecords.totalAmount}), 0)`,
      })
      .from(schema.salesRecords)
      .where(
        and(
          gte(schema.salesRecords.businessDate, monthAgo),
          lte(schema.salesRecords.businessDate, todayIst),
          eq(schema.salesRecords.isVoided, false),
        ),
      )
      .groupBy(schema.salesRecords.businessDate);

    const expensesByDay = await db
      .select({
        date: schema.expenses.businessDate,
        total: sql<string>`COALESCE(SUM(${schema.expenses.totalAmount}), 0)`,
      })
      .from(schema.expenses)
      .where(
        and(
          gte(schema.expenses.businessDate, monthAgo),
          lte(schema.expenses.businessDate, todayIst),
          eq(schema.expenses.isDeleted, false),
        ),
      )
      .groupBy(schema.expenses.businessDate);

    const salesDayMap = new Map(salesByDay.map((r) => [r.date, Number(r.total)]));
    const expDayMap = new Map(expensesByDay.map((r) => [r.date, Number(r.total)]));

    const buildSeries = (start: string, days: number) =>
      Array.from({ length: days }, (_, i) => {
        const d = shiftIstDate(start, i);
        return {
          date: d,
          label: d.slice(5), // MM-DD
          sales: salesDayMap.get(d) ?? 0,
          expenses: expDayMap.get(d) ?? 0,
        };
      });

    const weeklySeries = buildSeries(weekAgo, 7);
    const monthlySeries = buildSeries(monthAgo, 30);

    // 10. Unread notifications count
    const [notifAgg] = await db
      .select({ total: count() })
      .from(schema.notifications)
      .where(eq(schema.notifications.isRead, false));

    const totalSales = Number(salesAgg?.revenue ?? 0);
    const totalExpenses = Number(expenseAgg?.total ?? 0);
    const totalCostEstimate = Number(salesAgg?.costEstimate ?? 0);
    const totalSalesRows = Number(salesAgg?.totalSalesRows ?? 0);
    const withCostCount = Number(salesAgg?.withCostCount ?? 0);

    // Use COGS when recipe costs exist; otherwise estimate against period expenses and flag clearly
    const hasCompleteCogs = totalSalesRows > 0 && withCostCount === totalSalesRows;
    const estimatedProfit = hasCompleteCogs
      ? totalSales - totalCostEstimate
      : totalSales - totalExpenses;

    return NextResponse.json({
      range,
      todayIst,
      kpis: {
        totalSales,
        totalExpenses,
        estimatedProfit,
        profitBasis: hasCompleteCogs ? "cogs_estimate" : "cashflow_estimate",
        biryanisSold: Number(biryaniAgg?.qty ?? 0),
        totalOrders,
        pendingOrders,
        completedOrders,
        cancelledOrders,
        totalCustomers: Number(custAgg?.total ?? 0),
        lowStockCount: Number(lowStockAgg?.total ?? 0),
        bestSellingItem: bestRows[0]
          ? {
              name: bestRows[0].productName,
              qty: Number(bestRows[0].qty),
              revenue: Number(bestRows[0].revenue),
            }
          : null,
        availableBiryaniQty,
        todayStock: {
          prepared: Number(stockAgg?.prepared ?? 0),
          reserved: Number(stockAgg?.reserved ?? 0),
          sold: Number(stockAgg?.sold ?? 0),
          wasted: Number(stockAgg?.wasted ?? 0),
        },
        unreadNotifications: Number(notifAgg?.total ?? 0),
      },
      weeklySeries,
      monthlySeries,
    });
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}
