import { ExpensesClient } from "@/components/admin/ExpensesClient";
import { requireAdminPage } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function ExpensesPage() {
  const user = await requireAdminPage("expenses:view");
  return <ExpensesClient canManage={hasPermission(user.role, "expenses:manage")} />;
}
