import { and, count, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { USER_ROLES } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { describeDbError } from "@/lib/db-errors";
import { hashPassword } from "@/lib/password";
import { getClientIp } from "@/lib/rate-limit";

const patchUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(24).nullable().optional(),
  role: z.enum(USER_ROLES).optional(),
  isActive: z.boolean().optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi("users:manage");
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const userId = Number(rawId);
  if (!Number.isInteger(userId) || userId <= 0) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = patchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation error" },
      { status: 400 },
    );
  }

  try {
    const db = getDb();
    const [target] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);

    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const d = parsed.data;
    const demotingOrDeactivating =
      target.role === "super_admin" &&
      target.isActive &&
      ((d.role !== undefined && d.role !== "super_admin") ||
        d.isActive === false);

    if (demotingOrDeactivating) {
      const [activeAdmins] = await db
        .select({ total: count() })
        .from(schema.users)
        .where(
          and(
            eq(schema.users.role, "super_admin"),
            eq(schema.users.isActive, true),
          ),
        );
      if (Number(activeAdmins?.total ?? 0) <= 1) {
        return NextResponse.json(
          { error: "Cannot deactivate or demote the last active Super Admin." },
          { status: 409 },
        );
      }
    }

    const updatePayload: Partial<typeof schema.users.$inferInsert> = {};
    if (d.name !== undefined) updatePayload.name = d.name;
    if (d.phone !== undefined) updatePayload.phone = d.phone;
    if (d.role !== undefined) updatePayload.role = d.role;
    if (d.isActive !== undefined) updatePayload.isActive = d.isActive;
    if (d.newPassword !== undefined) {
      updatePayload.passwordHash = hashPassword(d.newPassword);
    }

    if (Object.keys(updatePayload).length > 0) {
      await db
        .update(schema.users)
        .set(updatePayload)
        .where(eq(schema.users.id, userId));
    }

    // Revoke active sessions if deactivated or password reset
    if (d.isActive === false || d.newPassword !== undefined) {
      await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
    }

    await recordAuditLog({
      user: auth.user,
      action: d.newPassword ? "user.password_reset" : "user.updated",
      entityType: "user",
      entityId: userId,
      beforeData: { name: target.name, role: target.role, isActive: target.isActive },
      afterData: {
        name: d.name ?? target.name,
        role: d.role ?? target.role,
        isActive: d.isActive ?? target.isActive,
      },
      ipAddress: getClientIp(req),
    });

    const [updated] = await db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        phone: schema.users.phone,
        role: schema.users.role,
        isActive: schema.users.isActive,
        lastLoginAt: schema.users.lastLoginAt,
      })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);

    return NextResponse.json({ user: updated });
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}
