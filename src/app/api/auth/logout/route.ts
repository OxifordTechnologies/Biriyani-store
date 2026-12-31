import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import {
  clearSessionCookie,
  destroyCurrentSession,
  getCurrentAdmin,
} from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const user = await getCurrentAdmin();
  await destroyCurrentSession();
  if (user) {
    await recordAuditLog({
      user,
      action: "auth.logout",
      entityType: "user",
      entityId: user.id,
      ipAddress: getClientIp(req),
    });
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
