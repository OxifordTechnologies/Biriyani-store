import { RecipesClient } from "@/components/admin/RecipesClient";
import { requireAdminPage } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function RecipesPage() {
  await requireAdminPage("recipes:manage");
  return <RecipesClient />;
}
