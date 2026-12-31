import { createHash, randomBytes } from "crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";

export const CUSTOMER_SESSION_COOKIE_NAME = "chankile_customer_session";
const CUSTOMER_SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export interface CustomerProfile {
  id: number;
  name: string;
  mobile: string;
  place: string | null;
  email: string | null;
  whatsapp: string | null;
  addresses: string[];
  totalOrders: number;
  totalSpent: number;
  lastOrderDate: string | null;
  createdAt: string;
}

declare global {
  // eslint-disable-next-line no-var
  var __chankileCustomerSchemaReady: Promise<void> | undefined;
}

export async function ensureCustomerAuthSchema(): Promise<void> {
  if (!globalThis.__chankileCustomerSchemaReady) {
    globalThis.__chankileCustomerSchemaReady = (async () => {
      const db = getDb();
      await db.execute(
        sql`ALTER TABLE customers ADD COLUMN IF NOT EXISTS place VARCHAR(140)`,
      );
      await db.execute(
        sql`ALTER TABLE customers ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255)`,
      );
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS customer_sessions (
          id_hash VARCHAR(64) PRIMARY KEY,
          customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
          expires_at TIMESTAMPTZ NOT NULL,
          ip_address VARCHAR(64),
          user_agent VARCHAR(255),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      await db.execute(
        sql`CREATE INDEX IF NOT EXISTS customer_sessions_customer_idx ON customer_sessions (customer_id)`,
      );
      await db.execute(
        sql`CREATE INDEX IF NOT EXISTS customer_sessions_expires_idx ON customer_sessions (expires_at)`,
      );
    })().catch((err) => {
      globalThis.__chankileCustomerSchemaReady = undefined;
      throw err;
    });
  }
  return globalThis.__chankileCustomerSchemaReady;
}

export function hashCustomerSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function serializeCustomer(row: {
  id: number;
  name: string;
  mobile: string;
  place: string | null;
  email: string | null;
  whatsapp: string | null;
  addresses: string[] | null;
  totalOrders: number;
  totalSpent: string | number;
  lastOrderDate: string | null;
  createdAt: Date | string;
  passwordHash?: string | null;
}): CustomerProfile {
  return {
    id: row.id,
    name: row.name,
    mobile: row.mobile,
    place: row.place ?? null,
    email: row.email ?? null,
    whatsapp: row.whatsapp ?? null,
    addresses: Array.isArray(row.addresses)
      ? row.addresses.filter((a): a is string => typeof a === "string" && a.trim().length > 0)
      : [],
    totalOrders: Number(row.totalOrders ?? 0),
    totalSpent: Number(row.totalSpent ?? 0),
    lastOrderDate: row.lastOrderDate ?? null,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : String(row.createdAt),
  };
}

export async function createCustomerSession(
  customerId: number,
  meta?: { ipAddress?: string | null; userAgent?: string | null },
): Promise<{ token: string; expiresAt: Date }> {
  await ensureCustomerAuthSchema();
  const token = randomBytes(32).toString("base64url");
  const idHash = hashCustomerSessionToken(token);
  const expiresAt = new Date(Date.now() + CUSTOMER_SESSION_DURATION_MS);

  const db = getDb();
  await db.insert(schema.customerSessions).values({
    idHash,
    customerId,
    expiresAt,
    ipAddress: meta?.ipAddress?.slice(0, 64) ?? null,
    userAgent: meta?.userAgent?.slice(0, 255) ?? null,
  });

  return { token, expiresAt };
}

export function attachCustomerSessionCookie(
  res: NextResponse,
  token: string,
  expiresAt: Date,
): void {
  res.cookies.set(CUSTOMER_SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export function clearCustomerSessionCookie(res: NextResponse): void {
  res.cookies.set(CUSTOMER_SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentCustomer(): Promise<CustomerProfile | null> {
  const store = await cookies();
  const token = store.get(CUSTOMER_SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    await ensureCustomerAuthSchema();
    const idHash = hashCustomerSessionToken(token);
    const db = getDb();
    const rows = await db
      .select({
        id: schema.customers.id,
        name: schema.customers.name,
        mobile: schema.customers.mobile,
        place: schema.customers.place,
        email: schema.customers.email,
        whatsapp: schema.customers.whatsapp,
        addresses: schema.customers.addresses,
        totalOrders: schema.customers.totalOrders,
        totalSpent: schema.customers.totalSpent,
        lastOrderDate: schema.customers.lastOrderDate,
        createdAt: schema.customers.createdAt,
      })
      .from(schema.customerSessions)
      .innerJoin(
        schema.customers,
        eq(schema.customerSessions.customerId, schema.customers.id),
      )
      .where(
        and(
          eq(schema.customerSessions.idHash, idHash),
          gt(schema.customerSessions.expiresAt, new Date()),
        ),
      )
      .limit(1);

    if (!rows[0]) return null;
    return serializeCustomer(rows[0]);
  } catch {
    return null;
  }
}

export async function destroyCurrentCustomerSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(CUSTOMER_SESSION_COOKIE_NAME)?.value;
  if (!token) return;
  try {
    await ensureCustomerAuthSchema();
    const idHash = hashCustomerSessionToken(token);
    const db = getDb();
    await db
      .delete(schema.customerSessions)
      .where(eq(schema.customerSessions.idHash, idHash));
  } catch {
    // Ignore DB errors while clearing cookie
  }
}

// Lightweight in-memory rate limiter for customer auth: 12 attempts / 15 min per key
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 12;
const authAttempts = new Map<string, number[]>();

export function allowCustomerAuthAttempt(key: string): boolean {
  const now = Date.now();
  const prev = authAttempts.get(key) ?? [];
  const recent = prev.filter((ts) => now - ts < AUTH_WINDOW_MS);
  if (recent.length >= AUTH_MAX_ATTEMPTS) {
    authAttempts.set(key, recent);
    return false;
  }
  recent.push(now);
  authAttempts.set(key, recent);
  if (authAttempts.size > 3000) {
    const oldest = authAttempts.keys().next().value;
    if (oldest) authAttempts.delete(oldest);
  }
  return true;
}

export function resetCustomerAuthRateLimitForTests(): void {
  authAttempts.clear();
}
