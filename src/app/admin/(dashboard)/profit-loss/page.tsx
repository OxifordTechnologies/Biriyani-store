import { PhasePlaceholder } from "@/components/admin/PhasePlaceholder";
import { requireAdminPage } from "@/lib/auth";

export default async function ProfitLossPage() {
  await requireAdminPage("profit:view");
  return (
    <PhasePlaceholder
      title="Profit & Loss Statement"
      phase={5}
      description="Accurately separate daily ingredient purchases from actual Cost of Goods Sold (COGS) to measure real Gross and Net Profit."
      features={[
        "Gross & Net Profit formulas",
        "COGS from recipe usage",
        "Estimated profit labeling",
        "Profit per biryani & margin %",
        "Wastage, delivery & discount costs",
        "Loss-making product detection",
      ]}
    />
  );
}
