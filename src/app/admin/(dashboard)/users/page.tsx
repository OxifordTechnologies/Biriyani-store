import { UsersClient } from "@/components/admin/UsersClient";
import { requireAdminPage } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  await requireAdminPage("users:manage");
  return <UsersClient />;
}
