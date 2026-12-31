import { OverviewDashboard } from "@/components/admin/OverviewDashboard";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const sp = await searchParams;
  return <OverviewDashboard deniedNotice={sp.denied === "1"} />;
}
