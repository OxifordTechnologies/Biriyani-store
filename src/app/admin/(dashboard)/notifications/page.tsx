import { PhasePlaceholder } from "@/components/admin/PhasePlaceholder";
import { requireAdminPage } from "@/lib/auth";

export default async function NotificationsPage() {
  await requireAdminPage("notifications:view");
  return (
    <PhasePlaceholder
      title="Notifications Center"
      phase={6}
      description="In-app alerts for new orders, low stock, pending queues, expense spikes, excessive wastage, and daily summaries."
      features={[
        "New order & party enquiry alerts",
        "Low ingredient & biryani stock",
        "Expense spike & wastage warnings",
        "Daily sales & profit summary",
      ]}
    />
  );
}
