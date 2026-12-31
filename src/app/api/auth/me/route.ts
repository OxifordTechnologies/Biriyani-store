import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { getPermissionsForRole } from "@/lib/rbac";

export async function GET() {
  const user = await getCurrentAdmin();
  if (!user) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }
  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      permissions: getPermissionsForRole(user.role),
    },
  });
}
