import { PhasePlaceholder } from "@/components/admin/PhasePlaceholder";
import { requireAdminPage } from "@/lib/auth";

export default async function MenuPage() {
  await requireAdminPage("menu:manage");
  return (
    <PhasePlaceholder
      title="Dynamic Food Menu"
      phase={4}
      description="Manage all 8 categories, English/Malayalam dish names, photos, portions, add-ons, offer prices, and instant availability."
      features={[
        "8 categories incl. Chicken/Beef/Kappa",
        "English & Malayalam names",
        "Portion variants & add-ons",
        "Offer pricing & bestseller badges",
        "One-click enable / sold-out toggle",
      ]}
    />
  );
}
