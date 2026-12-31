import path from "path";
import { PGlite } from "@electric-sql/pglite";
import dotenv from "dotenv";
import { asc, eq, sql } from "drizzle-orm";
import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { Client } from "pg";
import * as schema from "../src/db/schema";
import { hashPassword } from "../src/lib/password";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const INITIAL_CATEGORIES = [
  { slug: "chicken-biriyani", nameEn: "Chicken Biriyani", nameMl: "ചിക്കൻ ബിരിയാണി", sortOrder: 1 },
  { slug: "beef-biriyani", nameEn: "Beef Biriyani", nameMl: "ബീഫ് ബിരിയാണി", sortOrder: 2 },
  { slug: "kappa-biriyani", nameEn: "Kappa Biriyani", nameMl: "കപ്പ ബിരിയാണി", sortOrder: 3 },
  { slug: "thengachor", nameEn: "Thengachor", nameMl: "തേങ്ങാച്ചോറ്", sortOrder: 4 },
  { slug: "tiffin-items", nameEn: "Tiffin items", nameMl: "ടിഫിൻ വിഭവങ്ങൾ", sortOrder: 5 },
  { slug: "beverages", nameEn: "Beverages", nameMl: "പാനീയങ്ങൾ", sortOrder: 6 },
  { slug: "special-combos", nameEn: "Special combos", nameMl: "സ്പെഷ്യൽ കോംബോകൾ", sortOrder: 7 },
  { slug: "party-orders", nameEn: "Party orders", nameMl: "പാർട്ടി ഓർഡറുകൾ", sortOrder: 8 },
];

function isPgUrl(url: string | undefined): url is string {
  return Boolean(url && (url.startsWith("postgres://") || url.startsWith("postgresql://")));
}

async function seedDefaults(db: NodePgDatabase<typeof schema>) {
  // 1. Singleton site_settings (preserves Chankile Biriyani defaults)
  const existingSettings = await db
    .select({ id: schema.siteSettings.id })
    .from(schema.siteSettings)
    .where(eq(schema.siteSettings.id, 1))
    .limit(1);

  if (!existingSettings.length) {
    await db.insert(schema.siteSettings).values({
      id: 1,
      businessName: "Chankile Biriyani",
      businessNameMl: "ചങ്കിലെ ബിരിയാണി",
      logoUrl: "/assets/images/logo.webp",
      phone: "+91 85472 51619",
      whatsappNumber: "919656567490",
      openingTime: "10:00",
      closingTime: "18:00",
      deliveryAvailable: true,
      deliveryFee: null,
      extraCharge: "0.00",
      minOrderAmount: "0.00",
      orderingPaused: false,
      maintenanceMode: false,
      heroHeading: "A little more joy in every bite.",
      heroSubheading:
        "Fragrant rice, slow-cooked spices and the kind of comfort that brings everyone to the table.",
      announcementText:
        "പാർട്ടി ഓർഡറുകൾ സ്വീകരിക്കുന്നതാണ് • Freshly prepared daily until 6:00 PM",
      socialLinks: { Instagram: "", Facebook: "" },
    });
    console.log("Default site_settings initialized.");
  }

  // 2. Initial 8 menu categories
  for (const cat of INITIAL_CATEGORIES) {
    await db
      .insert(schema.categories)
      .values(cat)
      .onConflictDoUpdate({
        target: schema.categories.slug,
        set: { nameEn: cat.nameEn, nameMl: cat.nameMl },
      });
  }
  console.log("Initial 8 menu categories ensured.");

  // 3. Initial Special Chicken Biriyani (₹120) product (slug 'scb' preserves legacy cart)
  const [chickenCat] = await db
    .select()
    .from(schema.categories)
    .where(eq(schema.categories.slug, "chicken-biriyani"))
    .limit(1);

  if (chickenCat) {
    const existingProduct = await db
      .select({ id: schema.products.id })
      .from(schema.products)
      .where(eq(schema.products.slug, "scb"))
      .limit(1);

    if (!existingProduct.length) {
      await db.insert(schema.products).values({
        categoryId: chickenCat.id,
        slug: "scb",
        nameEn: "Special Chicken Biriyani",
        nameMl: "സ്പെഷ്യൽ ചിക്കൻ ബിരിയാണി",
        description:
          "Kerala-style chicken biriyani, cooked with fragrant rice and spices.",
        imageUrl: "/assets/images/biriyani.jpg",
        price: "120.00",
        badge: "Bestseller",
        prepTimeMinutes: 20,
        isAvailable: true,
        isEnabled: true,
        isPopular: true,
        isBiryaniItem: true,
        trackDailyStock: true,
        sortOrder: 1,
      });
      console.log("Initial Special Chicken Biriyani (₹120) product created.");
    }
  }

  // 4. Primary Super Admin creation / env sync
  const existingAdmins = await db
    .select({ id: schema.users.id, email: schema.users.email })
    .from(schema.users)
    .where(eq(schema.users.role, "super_admin"))
    .orderBy(asc(schema.users.id))
    .limit(1);

  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envPass = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME?.trim() || "Chankile Super Admin";

  if (!existingAdmins.length) {
    const adminEmail = envEmail || "admin@chankilebiriyani.local";
    const isProd = process.env.NODE_ENV === "production";
    if (isProd && !envPass) {
      console.warn(
        "WARNING: No super_admin exists and ADMIN_PASSWORD is not set. Set ADMIN_EMAIL and ADMIN_PASSWORD and re-run migration.",
      );
    } else {
      await db.insert(schema.users).values({
        name: adminName,
        email: adminEmail,
        passwordHash: hashPassword(envPass || "Chankile@2026"),
        role: "super_admin",
        isActive: true,
      });
      console.log(`Initial super_admin created: ${adminEmail}`);
    }
  } else if (envEmail && envPass) {
    const primary = existingAdmins[0];
    await db
      .update(schema.users)
      .set({
        name: adminName,
        email: envEmail,
        passwordHash: hashPassword(envPass),
        isActive: true,
      })
      .where(eq(schema.users.id, primary.id));
    await db
      .delete(schema.loginAttempts)
      .where(eq(schema.loginAttempts.identifier, envEmail));
    console.log(`Primary super_admin synced from env: ${envEmail}`);
  }
}

async function main() {
  const isSupabaseFlag = process.argv.includes("--supabase");
  const migrationsFolder = path.resolve(process.cwd(), "drizzle");

  const remoteUrl = isSupabaseFlag
    ? process.env.SUPABASE_DATABASE_URL || process.env.DATABASE_URL
    : process.env.DATABASE_URL;

  if (isSupabaseFlag) {
    if (!isPgUrl(remoteUrl)) {
      console.error(
        "ERROR: Set SUPABASE_DATABASE_URL (or DATABASE_URL) starting with postgresql:// in .env.local before running `npm run db:migrate:supabase`.",
      );
      process.exit(1);
    }
    console.log("Target: Supabase PostgreSQL (LIVE)");
    const disableSsl =
      process.env.DATABASE_SSL === "false" ||
      remoteUrl.includes("localhost") ||
      remoteUrl.includes("127.0.0.1");

    const client = new Client({
      connectionString: remoteUrl,
      ...(disableSsl ? {} : { ssl: { rejectUnauthorized: false } }),
    });
    await client.connect();
    const db = drizzlePg(client, { schema });
    await migratePg(db, { migrationsFolder });
    console.log("Supabase migrations applied cleanly.");

    // Enable Row Level Security on every public table so Supabase anon keys cannot expose business data
    const tablesRes = await client.query<{ tablename: string }>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public'`,
    );
    for (const row of tablesRes.rows) {
      const safeName = row.tablename.replace(/"/g, '""');
      await client.query(`ALTER TABLE public."${safeName}" ENABLE ROW LEVEL SECURITY`);
    }
    console.log(`Row Level Security (RLS) enabled on ${tablesRes.rows.length} public tables.`);

    await seedDefaults(db);
    await client.end();
    console.log("Supabase initialization complete.");
    return;
  }

  if (isPgUrl(remoteUrl)) {
    console.log("Target: Remote PostgreSQL (DATABASE_URL)");
    const disableSsl =
      process.env.DATABASE_SSL === "false" ||
      remoteUrl.includes("localhost") ||
      remoteUrl.includes("127.0.0.1");
    const client = new Client({
      connectionString: remoteUrl,
      ...(disableSsl ? {} : { ssl: { rejectUnauthorized: false } }),
    });
    await client.connect();
    const db = drizzlePg(client, { schema });
    await migratePg(db, { migrationsFolder });
    await seedDefaults(db);
    await client.end();
    console.log("PostgreSQL initialization complete.");
    return;
  }

  // Default: Local offline embedded PostgreSQL (PGlite in .local-pgdata/)
  const dataDir = path.resolve(process.cwd(), ".local-pgdata");
  console.log(`Target: Local offline PostgreSQL (${dataDir})`);
  const pglite = new PGlite(dataDir);
  const db = drizzlePglite(pglite, { schema });
  await migratePglite(db, { migrationsFolder });
  const tbls = await db.execute(
    sql`SELECT COUNT(*)::int AS cnt FROM information_schema.tables WHERE table_schema = 'public'`,
  );
  const count = Number((tbls.rows[0] as { cnt?: number } | undefined)?.cnt ?? 0);
  console.log(`Local PostgreSQL migrations applied (${count} public tables).`);

  await seedDefaults(db as unknown as NodePgDatabase<typeof schema>);
  await pglite.close();
  console.log("Local offline PostgreSQL initialization complete.");
}

main().catch((err) => {
  console.error("db-init failed:", err);
  process.exit(1);
});
