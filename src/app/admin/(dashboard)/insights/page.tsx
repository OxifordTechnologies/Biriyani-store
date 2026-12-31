import { PhasePlaceholder } from "@/components/admin/PhasePlaceholder";
import { requireAdminPage } from "@/lib/auth";

export default async function InsightsPage() {
  await requireAdminPage("insights:view");
  return (
    <PhasePlaceholder
      title="Business Recommendations"
      phase={6}
      description="Transparent, data-backed rule engine highlighting prep quantities, rising costs, margin risks, and growth opportunities."
      features={[
        "Weekday biryani prep guidance",
        "Rising ingredient cost alerts",
        "High-margin vs loss-making items",
        "Wastage reduction opportunities",
        "Channel ROI breakdown",
      ]}
    />
  );
}
