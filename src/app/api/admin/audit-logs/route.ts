import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { requireAdminApi } from "@/lib/auth";
import { describeDbError } from "@/lib/db-errors";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi("audit:view");
  if (!auth.ok) return auth.response;

  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.auditLogs)
      .orderBy(desc(schema.auditLogs.createdAt))
      .limit(100);

    return NextResponse.json({ logs: rows });
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}
