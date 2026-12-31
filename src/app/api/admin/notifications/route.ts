import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireAdminApi } from "@/lib/auth";
import { describeDbError } from "@/lib/db-errors";

export const dynamic = "force-dynamic";

const markReadSchema = z.object({
  id: z.number().int().positive().optional(),
  markAll: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireAdminApi("notifications:view");
  if (!auth.ok) return auth.response;

  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.notifications)
      .orderBy(desc(schema.notifications.createdAt))
      .limit(40);

    return NextResponse.json({ notifications: rows });
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdminApi("notifications:view");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = markReadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  try {
    const db = getDb();
    if (parsed.data.markAll) {
      await db
        .update(schema.notifications)
        .set({ isRead: true, readAt: new Date() })
        .where(eq(schema.notifications.isRead, false));
    } else if (parsed.data.id) {
      await db
        .update(schema.notifications)
        .set({ isRead: true, readAt: new Date() })
        .where(eq(schema.notifications.id, parsed.data.id));
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}
