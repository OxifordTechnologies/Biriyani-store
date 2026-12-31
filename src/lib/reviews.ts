import { sql } from "drizzle-orm";
import { getDb } from "@/db";

export interface PublicReview {
  id: number;
  name: string;
  place: string | null;
  rating: number;
  comment: string;
  createdAt: string;
}

let schemaReady = false;

export async function ensureReviewsSchema(): Promise<void> {
  if (schemaReady) return;
  const db = getDb();
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS reviews (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      place TEXT,
      rating INTEGER NOT NULL DEFAULT 5,
      comment TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS idx_reviews_created ON reviews (created_at DESC, id DESC);
  `);

  const countRes = await db.execute(sql`SELECT COUNT(*)::int AS cnt FROM reviews`);
  const cnt = Number((countRes.rows[0] as { cnt?: number } | undefined)?.cnt ?? 0);
  if (cnt === 0) {
    await db.execute(sql`
      INSERT INTO reviews (name, place, rating, comment) VALUES
      ('Rahul Menon', 'Kochi', 5, 'Best Kerala-style chicken biriyani! Fragrant rice, tender masala chicken, and the raita + curry combo is spot on.'),
      ('Fathima N.', 'Thrissur', 5, 'Ordered 15 plates for a family get-together. Arrived steaming hot and everyone loved the authentic homemade taste.'),
      ('Arjun Krishna', 'Calicut', 5, 'Simple menu, unbeatable quality. ₹120 per plate is totally worth it!')
    `);
  }
  schemaReady = true;
}
