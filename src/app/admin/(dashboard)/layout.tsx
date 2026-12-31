import { eq } from "drizzle-orm";
import { AdminShell } from "@/components/admin/AdminShell";
import { getDb, schema } from "@/db";
import { requireAdminPage } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAdminPage("dashboard:view");

  let orderingPaused = false;
  try {
    const db = getDb();
    const [row] = await db
      .select({ orderingPaused: schema.siteSettings.orderingPaused })
      .from(schema.siteSettings)
      .where(eq(schema.siteSettings.id, 1))
      .limit(1);
    orderingPaused = Boolean(row?.orderingPaused);
  } catch {
    orderingPaused = false;
  }

  return (
    <AdminShell
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      }}
      orderingPaused={orderingPaused}
    >
      {children}
    </AdminShell>
  );
}
