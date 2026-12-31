import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import {
  ensureCustomerAuthSchema,
  getCurrentCustomer,
  serializeCustomer,
} from "@/lib/customer-auth";
import { normalizePhone, validIndianPhone } from "@/lib/format";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name.").max(140),
  place: z.string().trim().min(2, "Please enter your place.").max(140),
  email: z
    .string()
    .trim()
    .max(191)
    .optional()
    .refine(
      (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      "Enter a valid email address.",
    ),
  whatsapp: z.string().trim().max(20).optional(),
  address: z.string().trim().max(300).optional(),
});

export async function GET() {
  const customer = await getCurrentCustomer();
  return NextResponse.json({ customer });
}

export async function PATCH(req: Request) {
  const current = await getCurrentCustomer();
  if (!current) {
    return NextResponse.json({ error: "Please login first." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message || "Invalid profile details.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  let whatsapp = current.whatsapp ?? current.mobile;
  if (parsed.data.whatsapp && parsed.data.whatsapp.trim()) {
    if (!validIndianPhone(parsed.data.whatsapp)) {
      return NextResponse.json(
        { error: "Enter a valid 10-digit WhatsApp number." },
        { status: 400 },
      );
    }
    whatsapp = normalizePhone(parsed.data.whatsapp);
  }

  const email =
    parsed.data.email && parsed.data.email.trim()
      ? parsed.data.email.trim().toLowerCase()
      : null;
  const address =
    parsed.data.address && parsed.data.address.trim()
      ? parsed.data.address.trim()
      : null;

  try {
    await ensureCustomerAuthSchema();
    const db = getDb();
    const restAddresses = current.addresses.filter((a) => a !== address);
    const nextAddresses = address
      ? [address, ...restAddresses].slice(0, 5)
      : current.addresses;

    const [updated] = await db
      .update(schema.customers)
      .set({
        name: parsed.data.name,
        place: parsed.data.place,
        email,
        whatsapp,
        addresses: nextAddresses,
      })
      .where(eq(schema.customers.id, current.id))
      .returning();

    return NextResponse.json({ customer: serializeCustomer(updated) });
  } catch (err) {
    console.error("Customer profile update error:", err);
    return NextResponse.json(
      { error: "Could not update profile." },
      { status: 500 },
    );
  }
}
