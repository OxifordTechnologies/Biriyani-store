import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { extractRows, getDb, getDbMode } from "@/db";
import { describeDbError } from "@/lib/db-errors";

export const dynamic = "force-dynamic";

export async function GET() {
  const mode = getDbMode();
  if (process.env.VERCEL === "1" && mode !== "supabase") {
    return NextResponse.json({
      status: "degraded",
      mode,
      database: "not_configured",
      hint: "Add your Supabase DATABASE_URL in Vercel Environment Variables.",
    });
  }

  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    const res = await db.execute(
      sql`SELECT COUNT(*)::int AS cnt FROM information_schema.tables WHERE table_schema = 'public'`,
    );
    const rows = extractRows<{ cnt?: number | string }>(res);
    const tableCount = Number(rows[0]?.cnt ?? 0);

    return NextResponse.json({
      status: tableCount >= 10 ? "ok" : "needs_migration",
      mode,
      database: "connected",
      tableCount,
      timezone: "Asia/Kolkata",
    });
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      {
        status: "degraded",
        mode,
        database: info.code,
        message: info.message,
        hint: info.hint,
      },
      { status: 503 },
    );
  }
}
