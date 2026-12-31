import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import {
  allowCustomerAuthAttempt,
  attachCustomerSessionCookie,
  createCustomerSession,
  ensureCustomerAuthSchema,
  serializeCustomer,
} from "@/lib/customer-auth";
import { normalizePhone, validIndianPhone } from "@/lib/format";
import { hashPassword } from "@/lib/password";
import { getClientIp } from "@/lib/rate-limit";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name.").max(140),
  mobile: z.string().trim().min(10, "Enter a 10-digit mobile number.").max(20),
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
  password: z
    .string()
    .min(6, "Password must be at least 6 characters.")
    .max(128),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  if (!allowCustomerAuthAttempt(`reg:${ip}`)) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a few minutes and try again." },
      { status: 429 },
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message || "Please check your details.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const data = parsed.data;
  if (!validIndianPhone(data.mobile)) {
    return NextResponse.json(
      { error: "Enter a valid 10-digit Indian mobile number." },
      { status: 400 },
    );
  }

  const mobile = normalizePhone(data.mobile);
  let whatsapp = mobile;
  if (data.whatsapp && data.whatsapp.trim()) {
    if (!validIndianPhone(data.whatsapp)) {
      return NextResponse.json(
        { error: "Enter a valid 10-digit WhatsApp number." },
        { status: 400 },
      );
    }
    whatsapp = normalizePhone(data.whatsapp);
  }

  const email = data.email && data.email.trim() ? data.email.trim().toLowerCase() : null;
  const address = data.address && data.address.trim() ? data.address.trim() : null;

  try {
    await ensureCustomerAuthSchema();
    const db = getDb();

    const [existing] = await db
      .select()
      .from(schema.customers)
      .where(eq(schema.customers.mobile, mobile))
      .limit(1);

    let savedRow;
    if (existing) {
      if (existing.passwordHash) {
        return NextResponse.json(
          { error: "This mobile number is already registered. Please login." },
          { status: 409 },
        );
      }

      const existingAddrs = Array.isArray(existing.addresses)
        ? existing.addresses
        : [];
      const nextAddrs =
        address && !existingAddrs.includes(address)
          ? [address, ...existingAddrs].slice(0, 5)
          : existingAddrs;

      const [updated] = await db
        .update(schema.customers)
        .set({
          name: data.name,
          place: data.place,
          email: email ?? existing.email,
          whatsapp,
          addresses: nextAddrs,
          passwordHash: hashPassword(data.password),
        })
        .where(eq(schema.customers.id, existing.id))
        .returning();
      savedRow = updated;
    } else {
      const [inserted] = await db
        .insert(schema.customers)
        .values({
          name: data.name,
          mobile,
          place: data.place,
          email,
          whatsapp,
          addresses: address ? [address] : [],
          passwordHash: hashPassword(data.password),
        })
        .returning();
      savedRow = inserted;
    }

    const { token, expiresAt } = await createCustomerSession(savedRow.id, {
      ipAddress: ip,
      userAgent: req.headers.get("user-agent"),
    });

    const res = NextResponse.json(
      { customer: serializeCustomer(savedRow) },
      { status: 201 },
    );
    attachCustomerSessionCookie(res, token, expiresAt);
    return res;
  } catch (err) {
    console.error("Customer register error:", err);
    return NextResponse.json(
      { error: "Could not create account. Please try again." },
      { status: 500 },
    );
  }
}
