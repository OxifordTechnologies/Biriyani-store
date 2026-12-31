import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { recordAuditLog } from "@/lib/audit";
import { attachSessionCookie, createSession } from "@/lib/auth";
import {
  allowCustomerAuthAttempt,
  attachCustomerSessionCookie,
  createCustomerSession,
  ensureCustomerAuthSchema,
  serializeCustomer,
} from "@/lib/customer-auth";
import { normalizePhone, validIndianPhone } from "@/lib/format";
import { verifyPassword } from "@/lib/password";
import {
  checkLoginRateLimit,
  getClientIp,
  recordLoginAttempt,
} from "@/lib/rate-limit";

const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(120).optional(),
  mobile: z.string().trim().min(1).max(120).optional(),
  password: z.string().min(1, "Enter your password.").max(128),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const body = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    const msg =
      parsed.error.issues[0]?.message ||
      "Enter mobile number or email and password.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const rawIdentifier = (parsed.data.identifier ?? parsed.data.mobile ?? "").trim();
  if (!rawIdentifier) {
    return NextResponse.json(
      { error: "Enter mobile number or email." },
      { status: 400 },
    );
  }

  const isEmail = rawIdentifier.includes("@");

  if (isEmail) {
    const emailParsed = z.string().email().safeParse(rawIdentifier);
    if (!emailParsed.success) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 },
      );
    }
    const email = emailParsed.data.toLowerCase();

    try {
      const db = getDb();

      // 1. Check if this email + password belongs to an active Admin / Staff user
      const [adminUser] = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.email, email))
        .limit(1);

      if (adminUser && adminUser.isActive) {
        const limit = await checkLoginRateLimit(email, ip);
        if (!limit.allowed) {
          return NextResponse.json(
            {
              error: `Too many failed login attempts. Try again in ${limit.retryAfterMinutes} minutes.`,
            },
            { status: 429 },
          );
        }

        const adminOk = verifyPassword(parsed.data.password, adminUser.passwordHash);
        await recordLoginAttempt(email, ip, adminOk);

        if (adminOk) {
          const { token, expiresAt } = await createSession(adminUser.id, {
            ipAddress: ip,
            userAgent: req.headers.get("user-agent"),
          });

          await db
            .update(schema.users)
            .set({ lastLoginAt: new Date() })
            .where(eq(schema.users.id, adminUser.id));

          await recordAuditLog({
            user: { id: adminUser.id, email: adminUser.email, role: adminUser.role },
            action: "auth.login",
            entityType: "user",
            entityId: adminUser.id,
            ipAddress: ip,
          });

          const res = NextResponse.json({
            adminRedirect: "/admin",
            user: {
              id: adminUser.id,
              name: adminUser.name,
              email: adminUser.email,
              role: adminUser.role,
            },
          });
          attachSessionCookie(res, token, expiresAt);
          return res;
        }
      }

      // 2. Otherwise check Customer account by email
      if (
        !allowCustomerAuthAttempt(`login-ip:${ip}`) ||
        !allowCustomerAuthAttempt(`login-email:${email}`)
      ) {
        return NextResponse.json(
          { error: "Too many login attempts. Please wait a few minutes and try again." },
          { status: 429 },
        );
      }

      await ensureCustomerAuthSchema();
      const [custRow] = await db
        .select()
        .from(schema.customers)
        .where(eq(schema.customers.email, email))
        .limit(1);

      if (
        !custRow ||
        !custRow.passwordHash ||
        !verifyPassword(parsed.data.password, custRow.passwordHash)
      ) {
        return NextResponse.json(
          { error: "Invalid email or password." },
          { status: 401 },
        );
      }

      const { token, expiresAt } = await createCustomerSession(custRow.id, {
        ipAddress: ip,
        userAgent: req.headers.get("user-agent"),
      });

      const res = NextResponse.json({ customer: serializeCustomer(custRow) });
      attachCustomerSessionCookie(res, token, expiresAt);
      return res;
    } catch (err) {
      console.error("Email login error:", err);
      return NextResponse.json(
        { error: "Login failed. Please try again." },
        { status: 500 },
      );
    }
  }

  // Mobile number login (Customer)
  if (!validIndianPhone(rawIdentifier)) {
    return NextResponse.json(
      { error: "Enter a valid 10-digit Indian mobile number or email." },
      { status: 400 },
    );
  }

  const mobile = normalizePhone(rawIdentifier);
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
