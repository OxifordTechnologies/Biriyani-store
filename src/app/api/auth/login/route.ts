import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { recordAuditLog } from "@/lib/audit";
import { attachSessionCookie, createSession } from "@/lib/auth";
import { describeDbError } from "@/lib/db-errors";
import { verifyPassword } from "@/lib/password";
import { getPermissionsForRole } from "@/lib/rbac";
import {
  checkLoginRateLimit,
  getClientIp,
  recordLoginAttempt,
} from "@/lib/rate-limit";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid credentials" },
      { status: 400 },
    );
  }

  const email = parsed.data.email.toLowerCase();
  const ip = getClientIp(req);

  try {
    const limit = await checkLoginRateLimit(email, ip);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Too many failed login attempts. Try again in ${limit.retryAfterMinutes} minutes.`,
        },
        { status: 429 },
      );
    }

    const db = getDb();
    const [user] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .limit(1);

    const passwordOk =
      Boolean(user) &&
      user.isActive &&
      verifyPassword(parsed.data.password, user.passwordHash);

    await recordLoginAttempt(email, ip, passwordOk);

    if (!passwordOk || !user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 },
      );
    }

    const { token, expiresAt } = await createSession(user.id, {
      ipAddress: ip,
      userAgent: req.headers.get("user-agent"),
    });

    await db
      .update(schema.users)
      .set({ lastLoginAt: new Date() })
      .where(eq(schema.users.id, user.id));

    await recordAuditLog({
      user: { id: user.id, email: user.email, role: user.role },
      action: "auth.login",
      entityType: "user",
      entityId: user.id,
      ipAddress: ip,
    });

    const res = NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        permissions: getPermissionsForRole(user.role),
      },
    });
    attachSessionCookie(res, token, expiresAt);
    return res;
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}
