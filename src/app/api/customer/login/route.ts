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
import { verifyPassword } from "@/lib/password";
import { getClientIp } from "@/lib/rate-limit";

const loginSchema = z.object({
  mobile: z.string().trim().min(10, "Enter a 10-digit mobile number.").max(20),
  password: z.string().min(1, "Enter your password.").max(128),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const body = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message || "Enter mobile number and password.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  if (!validIndianPhone(parsed.data.mobile)) {
    return NextResponse.json(
      { error: "Enter a valid 10-digit Indian mobile number." },
      { status: 400 },
    );
  }

  const mobile = normalizePhone(parsed.data.mobile);
  if (
    !allowCustomerAuthAttempt(`login-ip:${ip}`) ||
    !allowCustomerAuthAttempt(`login-mob:${mobile}`)
  ) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a few minutes and try again." },
      { status: 429 },
    );
  }

  try {
    await ensureCustomerAuthSchema();
    const db = getDb();

    const [row] = await db
      .select()
      .from(schema.customers)
      .where(eq(schema.customers.mobile, mobile))
      .limit(1);

    if (
      !row ||
      !row.passwordHash ||
      !verifyPassword(parsed.data.password, row.passwordHash)
    ) {
      return NextResponse.json(
        { error: "Invalid mobile number or password." },
        { status: 401 },
      );
    }

    const { token, expiresAt } = await createCustomerSession(row.id, {
      ipAddress: ip,
      userAgent: req.headers.get("user-agent"),
    });

    const res = NextResponse.json({ customer: serializeCustomer(row) });
    attachCustomerSessionCookie(res, token, expiresAt);
    return res;
  } catch (err) {
    console.error("Customer login error:", err);
    return NextResponse.json(
      { error: "Login failed. Please try again." },
      { status: 500 },
    );
  }
}
