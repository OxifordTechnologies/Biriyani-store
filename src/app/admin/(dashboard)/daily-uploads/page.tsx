import { DailyUploadsClient } from "@/components/admin/DailyUploadsClient";
import { requireAdminPage } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminDailyUploadsPage() {
  await requireAdminPage("expenses:view");
  return <DailyUploadsClient />;
}
