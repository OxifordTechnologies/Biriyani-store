import { SettingsClient } from "@/components/admin/SettingsClient";
import { requireAdminPage } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requireAdminPage("settings:manage");
  return <SettingsClient />;
}
