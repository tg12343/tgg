"use client";

import Link from "next/link";
import { formatShortDate } from "@/lib/plan";

type DayAdd = {
  day: string;
  added: number;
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
      telegram_count_source?: string | null;
      protection_bot_in_channel?: boolean;
      stored_present?: number;
      stored_left?: number;
      stored_total?: number;
      bot_started?: number;
      tracker_stored?: number;
      tracker_present?: number;
      coverage_pct?: number;
    };
    daily_adds?: DayAdd[];
  };
};

export function ChannelAudienceClient({ data }: Props) {
  const stats = data.stats || {};
  const storedTotal = stats.stored_total ?? 0;
  const storedPresent = stats.stored_present ?? 0;
  const storedLeft = stats.stored_left ?? 0;
  const daily = data.daily_adds || [];
  const ownerId = data.channel?.owner_telegram_id;
  const listedTotal = daily.reduce((sum, d) => sum + (d.added || 0), 0);

  return (
    <div className="space-y-6">
      {stats.protection_bot_in_channel === false ? (
        <p className="rounded-xl border border-danger-soft bg-danger-soft px-4 py-3 text-sm text-danger">
          Protection bot is not in this channel, so it stopped storing joins.
          {stats.telegram_count_source === "tracker"
            ? " Live Telegram count is from the join tracker bot."
            : ""}
          {(stats.tracker_stored || 0) > 0
            ? ` Tracker has stored ${Number(stats.tracker_stored).toLocaleString("en-US")} people here.`
            : ""}
        </p>
      ) : null}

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
            hint: stats.telegram_error
              ? "Count unavailable"
              : stats.telegram_count_source === "tracker"
                ? "From join tracker bot"
                : null,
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
          <h2 className="font-display text-base font-semibold sm:text-lg">Added by day</h2>
          <p className="mt-0.5 text-[13px] text-ink-faint">
            New people first stored that UTC day · {daily.length} days shown · {listedTotal} in
            this list · {storedTotal} total in DB
          </p>
        </div>
        {daily.length === 0 ? (
          <p className="px-4 py-8 text-sm text-ink-faint sm:px-5">
            No daily adds yet — counts appear after people join or leave while the bot is admin.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-bg/40 text-[11px] text-ink-faint">
                  <th className="px-4 py-2.5 font-medium sm:px-5">Date</th>
                  <th className="px-4 py-2.5 font-medium sm:px-5">People added</th>
                </tr>
              </thead>
              <tbody>
                {daily.map((row, i) => (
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
          </div>
        )}
      </section>
    </div>
  );
}
