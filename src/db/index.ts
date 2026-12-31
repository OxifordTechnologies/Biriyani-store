import path from "path";
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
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
  // eslint-disable-next-line no-var
  var __chankileIndexesReady: boolean | undefined;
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
  schedulePerformanceIndexes(globalThis.__chankileDb);
  return globalThis.__chankileDb;
}

function schedulePerformanceIndexes(db: AppDb) {
  if (globalThis.__chankileIndexesReady) return;
  globalThis.__chankileIndexesReady = true;
  const stmts = [
    "CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status)",
    "CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON orders (customer_id)",
    "CREATE INDEX IF NOT EXISTS idx_sales_sale_date ON sales (sale_date DESC)",
    "CREATE INDEX IF NOT EXISTS idx_expenses_expense_date ON expenses (expense_date DESC)",
    "CREATE INDEX IF NOT EXISTS idx_customers_mobile ON customers (mobile)",
    "CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions (token_hash)",
    "CREATE INDEX IF NOT EXISTS idx_daily_stock_date ON daily_stock (stock_date DESC)",
  ];
  void (async () => {
    for (const s of stmts) {
      try {
        await db.execute(sql.raw(s));
      } catch {
        // Ignore if table not yet migrated in isolated test runs
      }
    }
  })();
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
