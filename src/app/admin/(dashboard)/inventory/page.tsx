import { InventoryClient } from "@/components/admin/InventoryClient";
import { requireAdminPage } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  await requireAdminPage("inventory:manage");
  return <InventoryClient />;
}
