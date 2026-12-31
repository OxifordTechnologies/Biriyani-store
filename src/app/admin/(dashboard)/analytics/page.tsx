import { PhasePlaceholder } from "@/components/admin/PhasePlaceholder";
import { requireAdminPage } from "@/lib/auth";

export default async function AnalyticsPage() {
  await requireAdminPage("analytics:view");
  return (
    <PhasePlaceholder
      title="Sales Analytics"
      phase={5}
      description="Deep IST-aligned performance comparisons across weekdays, peak ordering hours, channels, cancellations, and wastage."
      features={[
        "Highest/lowest selling weekdays",
        "Hourly order heatmap",
        "Online vs offline & QR orders",
        "Expense breakdown pie chart",
        "Equivalent full-day comparisons",
      ]}
    />
  );
}
