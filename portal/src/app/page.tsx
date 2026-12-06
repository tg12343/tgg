import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { PortalDashboard } from "@/components/PortalDashboard";
import { getPortalSession } from "@/lib/session";
import { callNode } from "@/lib/nodeApi";

export default async function PortalPage() {
  const session = await getPortalSession();
  if (!session) redirect("/login");

  let account: any = null;
  try {
    const data = await callNode(`/portal/users/${session.telegramId}/me`);
    account = data?.account || null;
    if (account) account.username = session.username;
  } catch {
    account = null;
  }

  if (!account) {
    return (
      <AppShell title="Portal" subtitle="Profile missing — contact support.">
        <p className="text-sm text-ink-soft">No profile found for this login. Contact support.</p>
      </AppShell>
    );
  }

  return (
    <AppShell title="Your account" subtitle="Manage your plan and channels.">
      <PortalDashboard account={account} />
    </AppShell>
  );
}
