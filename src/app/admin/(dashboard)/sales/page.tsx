import { SalesClient } from "@/components/admin/SalesClient";
import { requireAdminPage } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SalesPage() {
  await requireAdminPage("sales:create");
  return <SalesClient />;
}
