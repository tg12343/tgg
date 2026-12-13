import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getAdminToken, apiBaseUrl } from "@/lib/session";
import { formatShortDate } from "@/lib/plan";

export default async function TrackerPage() {
  const token = await getAdminToken();
  if (!token) redirect("/login");

  let data: any = null;
  let error: string | null = null;
  try {
    const res = await fetch(`${apiBaseUrl()}/admin/tracker`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Admin-Token": token,
      },
      cache: "no-store",
    });
    if (res.status === 401) redirect("/login");
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.detail || body.error || "Failed to load tracker");
    }
    data = await res.json();
  } catch (e: any) {
    error = e?.message || "API offline";
  }

  const channels = data?.channels || [];
  const ledger = data?.ledger || {};
  const poller = data?.poller || {};

  return (
    <AppShell
      title="Join tracker"
      subtitle="Public channels where the tracker bot is admin. Joins stored from chat_member events only."
    >
      {error ? (
        <p className="rounded-xl border border-danger-soft bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      ) : (
        <div className="space-y-6">
          <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
            {[
              {
                label: "Bot",
                value: poller.username ? `@${poller.username}` : "off",
                hint: poller.running ? "polling" : poller.last_error || "not running",
              },
              { label: "Active channels", value: ledger.channels_active ?? 0 },
              { label: "People stored", value: ledger.people ?? 0, hint: `${ledger.present ?? 0} present` },
              { label: "Joins seen", value: poller.joins ?? 0 },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-line bg-white px-4 py-3.5">
                <p className="text-[11px] text-ink-faint">{s.label}</p>
                <p className="font-display mt-1 truncate text-2xl font-semibold tracking-tight text-ink">
                  {s.value}
                </p>
                {s.hint ? <p className="mt-0.5 text-[11px] text-ink-faint">{s.hint}</p> : null}
              </div>
            ))}
          </section>

          <section className="overflow-hidden rounded-2xl border border-line bg-white">
            <div className="border-b border-line px-4 py-3.5 sm:px-5">
              <h2 className="font-display text-base font-semibold sm:text-lg">Channels</h2>
              <p className="mt-0.5 text-[13px] text-ink-faint">
                Add the tracker bot as channel admin, then joins appear here.
              </p>
            </div>
            {channels.length === 0 ? (
              <p className="px-4 py-8 text-sm text-ink-faint sm:px-5">
                No channels yet. Run supabase/tracker.sql, set TRACKER_BOT_TOKEN, add the bot as
                admin on a public channel.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-line bg-bg/40 text-[11px] text-ink-faint">
                      <th className="px-4 py-2.5 font-medium sm:px-5">Channel</th>
                      <th className="px-3 py-2.5 font-medium">Status</th>
                      <th className="px-3 py-2.5 font-medium">Stored</th>
                      <th className="px-4 py-2.5 font-medium sm:px-5">Last event</th>
                    </tr>
                  </thead>
                  <tbody>
                    {channels.map((c: any, i: number) => (
                      <tr
                        key={c.chat_id}
                        className={`border-b border-line/60 ${i % 2 === 1 ? "bg-bg/40" : ""}`}
                      >
                        <td className="px-4 py-3 sm:px-5">
                          <Link
                            href={`/tracker/${c.chat_id}`}
                            className="font-medium text-ink hover:text-accent hover:underline"
                          >
                            {c.title || c.username || c.chat_id}
                          </Link>
                          <p className="text-xs text-ink-faint">
                            {c.username ? `@${c.username}` : c.chat_id}
                          </p>
                        </td>
                        <td className="px-3 py-3 capitalize text-ink-soft">{c.status}</td>
                        <td className="px-3 py-3 tabular-nums text-ink">
                          {Number(c.total || 0).toLocaleString("en-US")}
                          <span className="text-xs text-ink-faint">
                            {" "}
                            · {Number(c.present || 0).toLocaleString("en-US")} in
                          </span>
                        </td>
                        <td className="px-4 py-3 text-ink-faint sm:px-5">
                          {formatShortDate(c.last_event_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
