import { ClassicStorefront } from "@/components/storefront/ClassicStorefront";
import { buildStructuredData } from "@/lib/seo";
import { getPublicMenu, getPublicSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, menu] = await Promise.all([
    getPublicSettings(),
    getPublicMenu(),
  ]);

  const orderingOpen = !settings.maintenanceMode && !settings.orderingPaused;
  const structuredData = buildStructuredData(settings, menu);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <ClassicStorefront
        settings={settings}
        menu={menu}
        orderingOpen={orderingOpen}
      />
    </>
  );
}
