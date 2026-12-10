"use client";

import Link from "next/link";
import { formatShortDate } from "@/lib/plan";

type Member = {
  user_id: number;
  username?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  status?: string | null;
  is_present?: boolean;
  bot_started?: boolean;
  is_premium?: boolean;
  joined_at?: string | null;
  left_at?: string | null;
  first_seen_at?: string | null;
  last_seen_at?: string | null;
  tags?: string[] | null;
};

type Props = {
  data: {
    chat_id: number;
    channel?: {
      title?: string | null;
      username?: string | null;
      owner_telegram_id?: number | null;
      owner_username?: string | null;
      plan_status?: string | null;
      selected_plan?: string | null;
    };
    stats?: {
      telegram_count?: number | null;
      telegram_error?: string | null;
      stored_present?: number;
      stored_left?: number;
      stored_total?: number;
      bot_started?: number;
      coverage_pct?: number;
    };
    recent_joins?: Member[];
    recent_activity?: Member[];
    members?: Member[];
  };
};

function handle(m: Member) {
  const u = String(m.username || "").replace(/^@/, "");
  if (u) return `@${u}`;
  return null;
}

function displayName(m: Member) {
  const name = [m.first_name, m.last_name].filter(Boolean).join(" ").trim();
  return name || handle(m) || `User ${m.user_id}`;
}

function eventDate(m: Member) {
  return m.last_seen_at || m.left_at || m.joined_at || m.first_seen_at || null;
}

function joinedOrSeen(m: Member) {
  return m.joined_at || m.first_seen_at || null;
}

export function ChannelAudienceClient({ data }: Props) {
  const stats = data.stats || {};
  const members = data.members || [];
  const present = members.filter((m) => m.is_present);
  const left = members.filter((m) => !m.is_present);
  const storedTotal = stats.stored_total ?? members.length;
  const storedPresent = stats.stored_present ?? present.length;
  const storedLeft = stats.stored_left ?? left.length;
  const recent =
    data.recent_activity?.length
      ? data.recent_activity
      : data.recent_joins?.length
        ? data.recent_joins
        : members.slice(0, 20);
  const ownerId = data.channel?.owner_telegram_id;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 text-sm text-ink-soft">
        {data.channel?.username ? <span>@{data.channel.username}</span> : null}
        {data.channel?.owner_username ? (
          <span>
            Owner @{data.channel.owner_username}
            {ownerId ? (
              <>
                {" · "}
                <Link href={`/users/${ownerId}`} className="text-accent hover:underline">
                  Customer
                </Link>
              </>
            ) : null}
          </span>
        ) : ownerId ? (
          <Link href={`/users/${ownerId}`} className="text-accent hover:underline">
            View customer
          </Link>
        ) : null}
      </div>

      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        {[
          {
            label: "On Telegram now",
            value: stats.telegram_count != null ? stats.telegram_count : "—",
            hint: stats.telegram_error ? "Count unavailable" : null,
          },
          {
            label: "Stored in DB",
            value: storedTotal,
            hint: `${storedPresent} current · ${storedLeft} left`,
          },
          {
            label: "Coverage (current)",
            value: `${stats.coverage_pct ?? 0}%`,
            hint: "Current stored ÷ Telegram now",
          },
          {
            label: "Can DM",
            value: stats.bot_started ?? 0,
          },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-line bg-white px-4 py-3.5">
            <p className="text-[11px] text-ink-faint">{s.label}</p>
            <p className="font-display mt-1 text-2xl font-semibold tracking-tight text-ink">
              {s.value}
            </p>
            {s.hint ? (
              <p
                className={`mt-0.5 text-[11px] ${
                  s.label === "On Telegram now" && stats.telegram_error
                    ? "text-danger"
                    : "text-ink-faint"
                }`}
              >
                {s.hint}
              </p>
            ) : null}
          </div>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="border-b border-line px-4 py-3.5 sm:px-5">
          <h2 className="font-display text-base font-semibold sm:text-lg">Recent activity</h2>
          <p className="mt-0.5 text-[13px] text-ink-faint">
            Newest joins and leaves stored for this channel.
          </p>
        </div>
        {recent.length === 0 ? (
          <p className="px-4 py-8 text-sm text-ink-faint sm:px-5">
            No members stored yet — people appear after they join or leave while the bot is admin.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {recent.map((m) => (
              <li
                key={`r-${m.user_id}`}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5"
              >
                <div>
                  <p className="font-medium text-ink">{displayName(m)}</p>
                  <p className="text-xs text-ink-faint">
                    {handle(m) || `ID ${m.user_id}`}
                    {m.is_present ? "" : " · Left"}
                    {m.bot_started ? " · Can DM" : ""}
                  </p>
                </div>
                <p className="text-xs text-ink-faint">{formatShortDate(eventDate(m)) || "—"}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-line px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="font-display text-base font-semibold sm:text-lg">Recent members</h2>
            <p className="mt-0.5 text-[13px] text-ink-faint">
              Showing latest {members.length} · DB has {storedPresent} current · {storedLeft} left ·{" "}
              {storedTotal} total stored
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-bg/40 text-[11px] text-ink-faint">
                <th className="px-4 py-2.5 font-medium sm:px-5">Member</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Joined / seen</th>
                <th className="px-3 py-2.5 font-medium">Left</th>
                <th className="px-4 py-2.5 font-medium sm:px-5">Can DM</th>
              </tr>
            </thead>
            <tbody>
              {members.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-ink-faint sm:px-5">
                    Empty ledger for this channel.
                  </td>
                </tr>
              ) : (
                members.map((m, i) => (
                  <tr
                    key={m.user_id}
                    className={`border-b border-line/60 ${i % 2 === 1 ? "bg-bg/40" : ""}`}
                  >
                    <td className="px-4 py-3 sm:px-5">
                      <p className="font-medium text-ink">{displayName(m)}</p>
                      <p className="text-xs text-ink-faint">
                        {handle(m) || `ID ${m.user_id}`}
                        {m.is_premium ? " · Premium" : ""}
                      </p>
                    </td>
                    <td className="px-3 py-3 capitalize text-ink-soft">
                      {m.is_present ? m.status || "member" : "left"}
                    </td>
                    <td className="px-3 py-3 text-ink-faint">
                      {formatShortDate(joinedOrSeen(m)) || "—"}
                    </td>
                    <td className="px-3 py-3 text-ink-faint">
                      {m.is_present ? "—" : formatShortDate(m.left_at || m.last_seen_at) || "—"}
                    </td>
                    <td className="px-4 py-3 text-ink-soft sm:px-5">
                      {m.bot_started ? "Yes" : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
