import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { USER_ROLES } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { describeDbError } from "@/lib/db-errors";
import { hashPassword } from "@/lib/password";
import { getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(191),
  phone: z.string().trim().max(24).optional().nullable(),
  role: z.enum(USER_ROLES),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
});

export async function GET() {
  const auth = await requireAdminApi("users:manage");
  if (!auth.ok) return auth.response;

  try {
    const db = getDb();
    const rows = await db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        phone: schema.users.phone,
        role: schema.users.role,
        isActive: schema.users.isActive,
        lastLoginAt: schema.users.lastLoginAt,
        createdAt: schema.users.createdAt,
      })
      .from(schema.users)
      .orderBy(desc(schema.users.createdAt));

    return NextResponse.json({ users: rows });
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminApi("users:manage");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation error" },
      { status: 400 },
    );
  }

  const email = parsed.data.email.toLowerCase();

  try {
    const db = getDb();
    const existing = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .limit(1);

    if (existing.length) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 },
      );
    }

    const [created] = await db
      .insert(schema.users)
      .values({
        name: parsed.data.name,
        email,
        phone: parsed.data.phone || null,
        role: parsed.data.role,
        passwordHash: hashPassword(parsed.data.password),
        isActive: true,
      })
      .returning({ id: schema.users.id });

    const newId = created.id;
    await recordAuditLog({
      user: auth.user,
      action: "user.created",
      entityType: "user",
      entityId: newId,
      afterData: { name: parsed.data.name, email, role: parsed.data.role },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(
      {
        user: {
          id: newId,
          name: parsed.data.name,
          email,
          phone: parsed.data.phone || null,
          role: parsed.data.role,
          isActive: true,
        },
      },
      { status: 201 },
    );
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}
