import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureReviewsSchema, type PublicReview } from "@/lib/reviews";

const createReviewSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(60),
  place: z.string().trim().max(60).optional(),
  rating: z.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .min(5, "Write a short review (at least 5 characters).")
    .max(500),
});

interface RawReviewRow {
  id: number;
  name: string;
  place: string | null;
  rating: number;
  comment: string;
  created_at: string | Date;
}

export async function GET() {
  try {
    await ensureReviewsSchema();
    const db = getDb();
    const res = await db.execute(sql`
      SELECT id, name, place, rating, comment, created_at
      FROM reviews
      ORDER BY created_at DESC, id DESC
      LIMIT 24
    `);

    const rows = res.rows as unknown as RawReviewRow[];
    const reviews: PublicReview[] = rows.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      place: r.place ? String(r.place) : null,
      rating: Number(r.rating),
      comment: String(r.comment),
      createdAt: new Date(r.created_at).toISOString(),
    }));

    const totalCount = reviews.length;
    const averageRating = totalCount
      ? Number(
          (reviews.reduce((s, r) => s + r.rating, 0) / totalCount).toFixed(1),
        )
      : 5.0;

    return NextResponse.json(
      { reviews, averageRating, totalCount },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      },
    );
  } catch (err) {
    console.error("GET /api/reviews error:", err);
    return NextResponse.json(
      { error: "Failed to load reviews." },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = createReviewSchema.safeParse(body);
  if (!parsed.success) {
    const msg =
      parsed.error.issues[0]?.message || "Please fill all required fields.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  try {
    await ensureReviewsSchema();
    const db = getDb();
    const placeVal = parsed.data.place?.trim() || null;
    const res = await db.execute(sql`
      INSERT INTO reviews (name, place, rating, comment)
      VALUES (${parsed.data.name}, ${placeVal}, ${parsed.data.rating}, ${parsed.data.comment})
      RETURNING id, name, place, rating, comment, created_at
    `);

    const r = res.rows[0] as unknown as RawReviewRow;
    const review: PublicReview = {
      id: Number(r.id),
      name: String(r.name),
      place: r.place ? String(r.place) : null,
      rating: Number(r.rating),
      comment: String(r.comment),
      createdAt: new Date(r.created_at).toISOString(),
    };

    return NextResponse.json({ review }, { status: 201 });
  } catch (err) {
    console.error("POST /api/reviews error:", err);
    return NextResponse.json(
      { error: "Failed to submit review." },
      { status: 500 },
    );
  }
}
