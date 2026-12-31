import { PhasePlaceholder } from "@/components/admin/PhasePlaceholder";
import { requireAdminPage } from "@/lib/auth";

export default async function MarketingPage() {
  await requireAdminPage("marketing:manage");
  return (
    <PhasePlaceholder
      title="Offers, Coupons & Banners"
      phase={6}
      description="Schedule promotions, coupons, homepage banners, and QR campaign links without touching code."
      features={[
        "Percentage, fixed, BOGO & combo offers",
        "Scheduled banners & poster uploads",
        "QR campaign tracking",
        "Offer redemption & profit ROI",
      ]}
    />
  );
}
