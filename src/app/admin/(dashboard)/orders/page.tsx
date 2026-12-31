import { PhasePlaceholder } from "@/components/admin/PhasePlaceholder";
import { requireAdminPage } from "@/lib/auth";

export default async function OrdersPage() {
  await requireAdminPage("orders:view");
  return (
    <PhasePlaceholder
      title="Order Management"
      phase={4}
      description="Process customer orders across all 7 live statuses with automatic stock reservation and cancellation restore."
      features={[
        "Pending → Delivered / Cancelled workflow",
        "Automatic stock reservation & restore",
        "WhatsApp customer confirmation",
        "Staff assignment",
        "Full status history timeline",
      ]}
    />
  );
}
