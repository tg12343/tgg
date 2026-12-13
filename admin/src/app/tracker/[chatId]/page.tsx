import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getAdminToken, apiBaseUrl } from "@/lib/session";
import { formatShortDate } from "@/lib/plan";

export default async function TrackerChannelPage({
  params,
}: {
  params: Promise<{ chatId: string }>;
}) {
  const { chatId: raw } = await params;
  const chatId = Number(raw);
  if (!Number.isFinite(chatId)) notFound();

  const token = await getAdminToken();
  if (!token) redirect("/login");

  let data: any = null;
  let error: string | null = null;
  try {
    const res = await fetch(`${apiBaseUrl()}/admin/tracker/${chatId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Admin-Token": token,
      },
      cache: "no-store",
    });
    if (res.status === 401) redirect("/login");
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.detail || body.error || "Failed to load");
    }
    data = await res.json();
  } catch (e: any) {
    error = e?.message || "API offline";
  }

  const ch = data?.channel || {};
  const stats = data?.stats || {};
  const daily = data?.daily_adds || [];
  const title = ch.title || (ch.username ? `@${ch.username}` : `Channel ${chatId}`);
  const listed = daily.reduce((sum: number, d: { added?: number }) => sum + (d.added || 0), 0);

  return (
    <AppShell title={title} subtitle="Joins stored per UTC day while the tracker bot is admin.">
      <p className="mb-5">
        <Link href="/tracker" className="text-sm text-ink-soft transition hover:text-accent">
          ← Tracker
        </Link>
      </p>
      {error ? (
        <p className="rounded-xl border border-danger-soft bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      ) : (
        <div className="space-y-6">
          <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
            {[
              { label: "Status", value: ch.status || "—" },
              { label: "Stored", value: stats.stored_total ?? 0 },
              { label: "Present", value: stats.stored_present ?? 0 },
              { label: "Left", value: stats.stored_left ?? 0 },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-line bg-white px-4 py-3.5">
                <p className="text-[11px] text-ink-faint">{s.label}</p>
                <p className="font-display mt-1 text-2xl font-semibold tracking-tight text-ink">
                  {typeof s.value === "number" ? s.value.toLocaleString("en-US") : s.value}
                </p>
              </div>
            ))}
          </section>
          <section className="overflow-hidden rounded-2xl border border-line bg-white">
            <div className="border-b border-line px-4 py-3.5 sm:px-5">
              <h2 className="font-display text-base font-semibold sm:text-lg">Added by day</h2>
              <p className="mt-0.5 text-[13px] text-ink-faint">
                {daily.length} days · {listed.toLocaleString("en-US")} in this list
              </p>
            </div>
            {daily.length === 0 ? (
              <p className="px-4 py-8 text-sm text-ink-faint sm:px-5">
                No joins stored yet for this channel.
              </p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-bg/40 text-[11px] text-ink-faint">
                    <th className="px-4 py-2.5 font-medium sm:px-5">Date</th>
                    <th className="px-4 py-2.5 font-medium sm:px-5">People added</th>
                  </tr>
                </thead>
                <tbody>
                  {daily.map((row: { day: string; added: number }, i: number) => (
                    <tr
                      key={row.day}
                      className={`border-b border-line/60 ${i % 2 === 1 ? "bg-bg/40" : ""}`}
                    >
                      <td className="px-4 py-3 font-medium text-ink sm:px-5">
                        {formatShortDate(`${row.day}T12:00:00.000Z`)}
                        <span className="ml-2 text-xs font-normal text-ink-faint">{row.day}</span>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-ink sm:px-5">
                        {row.added.toLocaleString("en-US")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
