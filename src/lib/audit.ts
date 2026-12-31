import { getDb, schema } from "@/db";
import type { AuthUser } from "./auth";

export async function recordAuditLog(params: {
  user: Pick<AuthUser, "id" | "email" | "role"> | null;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  beforeData?: unknown;
  afterData?: unknown;
  ipAddress?: string | null;
}): Promise<void> {
  try {
    const db = getDb();
    await db.insert(schema.auditLogs).values({
      userId: params.user?.id ?? null,
      userEmail: params.user?.email ?? null,
      userRole: params.user?.role ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId !== undefined && params.entityId !== null ? String(params.entityId) : null,
      beforeData: params.beforeData ?? null,
      afterData: params.afterData ?? null,
      ipAddress: params.ipAddress?.slice(0, 64) ?? null,
    });
  } catch (err) {
    console.error("Failed to record audit log:", err);
  }
}
