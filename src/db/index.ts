import path from "path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { Pool } from "pg";
import * as schema from "./schema";

export type AppDb = NodePgDatabase<typeof schema>;
export type DbMode = "supabase" | "local_pglite";

declare global {
  // eslint-disable-next-line no-var
  var __chankileDb: AppDb | undefined;
  // eslint-disable-next-line no-var
  var __chankilePgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __chankilePglite: PGlite | undefined;
}

function isPostgresUrl(url: string | undefined): url is string {
  return Boolean(
    url && (url.startsWith("postgres://") || url.startsWith("postgresql://")),
  );
}

export function getDbMode(): DbMode {
  return isPostgresUrl(process.env.DATABASE_URL) ? "supabase" : "local_pglite";
}

export function getLocalPgDataDir(): string {
  return path.resolve(process.cwd(), ".local-pgdata");
}

// Plain lazy getter (no JS Proxy wrapper) cached on globalThis so Next.js HMR never double-opens PGlite.
export function getDb(): AppDb {
  if (globalThis.__chankileDb) {
    return globalThis.__chankileDb;
  }

  const dbUrl = process.env.DATABASE_URL;
  if (isPostgresUrl(dbUrl)) {
    const disableSsl =
      process.env.DATABASE_SSL === "false" ||
      dbUrl.includes("localhost") ||
      dbUrl.includes("127.0.0.1");

    const pool = new Pool({
      connectionString: dbUrl,
      max: 5,
      idleTimeoutMillis: 30_000,
      ...(disableSsl ? {} : { ssl: { rejectUnauthorized: false } }),
    });

    globalThis.__chankilePgPool = pool;
    globalThis.__chankileDb = drizzlePg(pool, { schema });
    return globalThis.__chankileDb;
  }

  // Local offline PostgreSQL via PGlite (never touches live Supabase!)
  const pglite = new PGlite(getLocalPgDataDir());
  globalThis.__chankilePglite = pglite;
  // PGlite and node-postgres share the exact same Drizzle PgDatabase query API
  globalThis.__chankileDb = drizzlePglite(pglite, { schema }) as unknown as AppDb;
  return globalThis.__chankileDb;
}

export function extractRows<T = Record<string, unknown>>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  if (
    result &&
    typeof result === "object" &&
    "rows" in result &&
    Array.isArray((result as { rows?: unknown }).rows)
  ) {
    return (result as { rows: T[] }).rows;
  }
  return [];
}

export async function closeDb(): Promise<void> {
  if (globalThis.__chankilePgPool) {
    await globalThis.__chankilePgPool.end();
    globalThis.__chankilePgPool = undefined;
  }
  if (globalThis.__chankilePglite) {
    await globalThis.__chankilePglite.close();
    globalThis.__chankilePglite = undefined;
  }
  globalThis.__chankileDb = undefined;
}

export { schema };
