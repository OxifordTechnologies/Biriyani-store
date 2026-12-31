import { createHash, randomBytes } from "crypto";
import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import type { UserRole } from "@/db/schema";
import { hasPermission, type Permission } from "./rbac";

export const SESSION_COOKIE_NAME = "chankile_session";
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  userId: number,
  meta?: { ipAddress?: string | null; userAgent?: string | null },
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("base64url");
  const idHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  const db = getDb();
  await db.insert(schema.sessions).values({
    idHash,
    userId,
    expiresAt,
    ipAddress: meta?.ipAddress?.slice(0, 64) ?? null,
    userAgent: meta?.userAgent?.slice(0, 255) ?? null,
  });

  return { token, expiresAt };
}

export function attachSessionCookie(
  res: NextResponse,
  token: string,
  expiresAt: Date,
): void {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentAdmin(): Promise<AuthUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const idHash = hashSessionToken(token);
    const db = getDb();
    const rows = await db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        phone: schema.users.phone,
        role: schema.users.role,
        isActive: schema.users.isActive,
      })
      .from(schema.sessions)
      .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
      .where(
        and(
          eq(schema.sessions.idHash, idHash),
          gt(schema.sessions.expiresAt, new Date()),
          eq(schema.users.isActive, true),
        ),
      )
      .limit(1);

    return rows[0] ?? null;
  } catch {
    return null;
  }
}

export async function destroyCurrentSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return;
  try {
    const idHash = hashSessionToken(token);
    const db = getDb();
    await db.delete(schema.sessions).where(eq(schema.sessions.idHash, idHash));
  } catch {
    // Ignore DB errors while clearing cookie
  }
}

export async function requireAdminPage(permission?: Permission): Promise<AuthUser> {
  const user = await getCurrentAdmin();
  if (!user) {
    redirect("/admin/login");
  }
  if (permission && !hasPermission(user.role, permission)) {
    redirect("/admin?denied=1");
  }
  return user;
}

export type ApiAuthResult =
  | { ok: true; user: AuthUser }
  | { ok: false; response: NextResponse };

export async function requireAdminApi(permission?: Permission): Promise<ApiAuthResult> {
  const user = await getCurrentAdmin();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  if (permission && !hasPermission(user.role, permission)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "You do not have permission to perform this action" },
        { status: 403 },
      ),
    };
  }
  return { ok: true, user };
}
