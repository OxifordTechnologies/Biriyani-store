import { and, count, eq, gte, or } from "drizzle-orm";
import { getDb, schema } from "@/db";

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILED_ATTEMPTS = 5;

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim().slice(0, 64);
  return (req.headers.get("x-real-ip") ?? "127.0.0.1").slice(0, 64);
}

export async function checkLoginRateLimit(
  identifier: string,
  ipAddress: string,
): Promise<{ allowed: boolean; retryAfterMinutes: number }> {
  const db = getDb();
  const since = new Date(Date.now() - WINDOW_MS);

  const [row] = await db
    .select({ total: count() })
    .from(schema.loginAttempts)
    .where(
      and(
        eq(schema.loginAttempts.succeeded, false),
        gte(schema.loginAttempts.attemptedAt, since),
        or(
          eq(schema.loginAttempts.identifier, identifier.toLowerCase()),
          eq(schema.loginAttempts.ipAddress, ipAddress),
        ),
      ),
    );

  const failed = Number(row?.total ?? 0);
  if (failed >= MAX_FAILED_ATTEMPTS) {
    return { allowed: false, retryAfterMinutes: 15 };
  }
  return { allowed: true, retryAfterMinutes: 0 };
}

export async function recordLoginAttempt(
  identifier: string,
  ipAddress: string,
  succeeded: boolean,
): Promise<void> {
  const db = getDb();
  await db.insert(schema.loginAttempts).values({
    identifier: identifier.toLowerCase().slice(0, 191),
    ipAddress: ipAddress.slice(0, 64),
    succeeded,
  });
}
