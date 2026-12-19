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
              { label: "People stored", value: ledger.people ?? 0, hint: `${ledger.present ?? 0} present · joins after bot was added` },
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
              <div>
                <div className="hidden border-b border-line bg-bg/40 px-5 py-2.5 text-[11px] text-ink-faint sm:grid sm:grid-cols-[1.4fr_0.7fr_0.8fr_1fr_0.9fr_7.5rem] sm:gap-3">
                  <span>Channel</span>
                  <span>On Telegram</span>
                  <span>Stored</span>
                  <span>Today / yesterday</span>
                  <span>Last event</span>
                  <span />
                </div>
                <ul>
                  {channels.map((c: any, i: number) => (
                    <li key={c.chat_id} className="border-b border-line/60 last:border-b-0">
                      <Link
                        href={`/tracker/${c.chat_id}`}
                        prefetch
                        className={`flex items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-accent-soft/40 sm:grid sm:grid-cols-[1.4fr_0.7fr_0.8fr_1fr_0.9fr_7.5rem] sm:gap-3 sm:px-5 ${
                          i % 2 === 1 ? "bg-bg/40" : ""
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink">
                            {c.title || c.username || c.chat_id}
                          </p>
                          <p className="truncate text-xs text-ink-faint">
                            {c.username ? `@${c.username}` : c.chat_id}
                            {c.ledger_in_channel === false ? " · bot not in channel" : ""}
                          </p>
                        </div>
                        <p className="hidden tabular-nums text-sm text-ink sm:block">
                          {c.telegram_count != null
                            ? Number(c.telegram_count).toLocaleString("en-US")
                            : "—"}
                        </p>
                        <p className="hidden tabular-nums text-sm text-ink sm:block">
                          {Number(c.total || 0).toLocaleString("en-US")}
                          <span className="text-xs text-ink-faint">
                            {" "}
                            · {Number(c.present || 0).toLocaleString("en-US")} in
                          </span>
                        </p>
                        <p className="hidden tabular-nums text-sm text-ink-soft sm:block">
                          {Number(c.today_added || 0).toLocaleString("en-US")} /{" "}
                          {Number(c.yesterday_added || 0).toLocaleString("en-US")}
                        </p>
                        <p className="hidden text-sm text-ink-faint sm:block">
                          {formatShortDate(c.last_event_at)}
                        </p>
                        <span className="shrink-0 rounded-full border border-line px-3 py-1 text-xs font-medium text-ink-soft sm:justify-self-end">
                          View list
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
