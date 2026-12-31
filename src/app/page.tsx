import { ClassicStorefront } from "@/components/storefront/ClassicStorefront";
import { getPublicMenu, getPublicSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, menu] = await Promise.all([
    getPublicSettings(),
    getPublicMenu(),
  ]);

  const orderingOpen = !settings.maintenanceMode && !settings.orderingPaused;

  return (
    <ClassicStorefront
      settings={settings}
      menu={menu}
      orderingOpen={orderingOpen}
    />
  );
}
