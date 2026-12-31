import { PhasePlaceholder } from "@/components/admin/PhasePlaceholder";
import { requireAdminPage } from "@/lib/auth";

export default async function PartyOrdersPage() {
  await requireAdminPage("party:manage");
  return (
    <PhasePlaceholder
      title="Party & Bulk Orders"
      phase={6}
      description="Manage enquiries for birthdays, weddings, family functions, office events, and college programmes."
      features={[
        "Website enquiry inbox",
        "Event date & guest count tracking",
        "Quote & confirmation status",
        "One-click WhatsApp follow-up",
      ]}
    />
  );
}
