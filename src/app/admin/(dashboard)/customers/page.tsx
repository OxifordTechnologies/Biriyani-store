import { PhasePlaceholder } from "@/components/admin/PhasePlaceholder";
import { requireAdminPage } from "@/lib/auth";

export default async function CustomersPage() {
  await requireAdminPage("customers:view");
  return (
    <PhasePlaceholder
      title="Customer CRM"
      phase={6}
      description="Customer directory with spend tracking, segmentation, order history, notes, and promotional consent."
      features={[
        "New / Regular / Frequent / Inactive / Bulk groups",
        "Total orders, spend & favourite dish",
        "Loyalty points & birthday offers",
        "Explicit promotional consent tracking",
      ]}
    />
  );
}
