import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { AdminConsole } from "@/components/AdminConsole";
import { getAdminToken, apiBaseUrl } from "@/lib/session";

export default async function AdminPage() {
  const token = await getAdminToken();
  if (!token) redirect("/login");

  let overview: any = null;
  let error: string | null = null;
  try {
    const res = await fetch(`${apiBaseUrl()}/admin/overview`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Admin-Token": token,
      },
      cache: "no-store",
    });
    if (res.status === 401) redirect("/login");
    if (!res.ok) throw new Error(await res.text());
    overview = await res.json();
  } catch (e: any) {
    error = e?.message || "API offline — start the bot API on :8000";
  }

  return (
    <AppShell title="Operations" subtitle="Payments, customers, and stored audience. Live Telegram counts are on each channel page.">
      {error ? (
        <p className="mb-6 rounded-xl border border-danger-soft bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
      {overview ? <AdminConsole overview={overview} /> : null}
    </AppShell>
  );
}
