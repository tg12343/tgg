"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { formatShortDate } from "@/lib/plan";
import { CUSTOM_PLAN, PLANS } from "@/lib/brand";

type Order = {
  public_id: string;
  full_name?: string;
  telegram_id: string | number;
  plan_label?: string;
  expected_amount_usdt?: number | string;
  submitted_at?: string | null;
};

type User = {
  telegram_id: number;
  username?: string | null;
  first_name?: string | null;
  selected_plan?: string | null;
  plan_status?: string | null;
  portal_username?: string | null;
};

type AudienceChannel = {
  chat_id: number;
  title?: string | null;
  username?: string | null;
  owner_telegram_id?: number | null;
  owner_username?: string | null;
  telegram_count?: number | null;
  telegram_error?: string | null;
  telegram_count_source?: string | null;
  protection_bot_in_channel?: boolean | null;
  db_active?: number;
  db_left?: number;
  db_total_seen?: number;
  db_bot_started?: number;
  coverage_pct?: number;
};

type OverviewChannel = {
  chat_id?: number | null;
  title?: string | null;
  username?: string | null;
  status?: string | null;
  telegram_id?: number;
  paused?: boolean;
};

type Overview = {
  bot?: { username?: string };
  poller?: { running?: boolean };
  stats?: Record<string, number>;
  settings?: { tip_ttl_hours?: number };
  pending_orders?: Order[];
  users?: User[];
  channels?: OverviewChannel[];
  audience?: {
    ok?: boolean;
    error?: string | null;
    ledger?: {
      people_rows?: number;
      people_active?: number;
      people_left?: number;
      people_bot_started?: number;
      chats_tracked?: number;
    };
    channels?: AudienceChannel[];
  };
  tracker?: {
    ok?: boolean;
    error?: string | null;
    ledger?: { people?: number; present?: number; left?: number; channels_active?: number };
    channels?: {
      chat_id: number;
      title?: string | null;
      total?: number;
      present?: number;
      today_added?: number;
      yesterday_added?: number;
    }[];
  };
};

type Row = {
  key: string;
  customerName: string;
  customerHandle: string | null;
  telegramId: number;
  plan: string;
  status: string | null;
  portal: string | null;
  channelLabel: string | null;
  chatId: number | null;
  telegramCount: number | null;
  stored: number | null;
  storedActive: number | null;
  storedLeft: number | null;
};

function planName(code?: string | null) {
  const all = [...PLANS, CUSTOM_PLAN];
  return all.find((p) => p.code === code)?.name || code || "—";
}

function statusTone(status?: string | null) {
  const s = String(status || "").toLowerCase();
  if (s === "active") return "text-accent";
  if (s === "blocked") return "text-danger";
  if (s === "expired") return "text-ink-faint";
  return "text-ink-soft";
}

function publicHandle(raw?: string | null) {
  const u = String(raw || "")
    .replace(/^@/, "")
    .trim();
  if (!u || u.startsWith("private_") || /^\d+$/.test(u)) return null;
  return `@${u}`;
}

function channelLabel(ch: { title?: string | null; username?: string | null }) {
  const handle = publicHandle(ch.username);
  if (handle) return handle;
  if (ch.title?.trim() && !/^private_/i.test(ch.title)) return ch.title.trim();
  return "Private channel";
}

export function AdminConsole({ overview }: { overview: Overview }) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>(overview.pending_orders || []);

  useEffect(() => {
    setOrders(overview.pending_orders || []);
  }, [overview.pending_orders]);
  const users = overview.users || [];
  const audienceByChat = useMemo(() => {
    const map = new Map<number, AudienceChannel>();
    for (const ch of overview.audience?.channels || []) {
      map.set(Number(ch.chat_id), ch);
    }
    return map;
  }, [overview.audience?.channels]);

  const channelsByOwner = useMemo(() => {
    const map = new Map<number, OverviewChannel[]>();
    for (const ch of overview.channels || []) {
      const oid = Number(ch.telegram_id);
      if (!Number.isFinite(oid)) continue;
      if (ch.status !== "verified" && ch.status !== "detected" && ch.status !== "pending") {
        continue;
      }
      const list = map.get(oid) || [];
      list.push(ch);
      map.set(oid, list);
    }
    return map;
  }, [overview.channels]);

  const rows: Row[] = useMemo(() => {
    const out: Row[] = [];
    for (const u of users) {
      const channels = channelsByOwner.get(Number(u.telegram_id)) || [];
      if (channels.length === 0) {
        out.push({
          key: `u-${u.telegram_id}`,
          customerName: u.first_name || "User",
          customerHandle: publicHandle(u.username),
          telegramId: u.telegram_id,
          plan: planName(u.selected_plan),
          status: u.plan_status || null,
          portal: u.portal_username || null,
          channelLabel: null,
          chatId: null,
          telegramCount: null,
          stored: null,
          storedActive: null,
          storedLeft: null,
        });
        continue;
      }
      for (const ch of channels) {
        const chatId = ch.chat_id != null ? Number(ch.chat_id) : null;
        const cov = chatId != null ? audienceByChat.get(chatId) : undefined;
        out.push({
          key: chatId != null ? `c-${chatId}` : `u-${u.telegram_id}-${ch.username || "x"}`,
          customerName: u.first_name || "User",
          customerHandle: publicHandle(u.username),
          telegramId: u.telegram_id,
          plan: planName(u.selected_plan),
          status: u.plan_status || null,
          portal: u.portal_username || null,
          channelLabel: channelLabel(ch),
          chatId,
          telegramCount: cov?.telegram_count ?? null,
          // Stored = everyone in DB (current + left)
          stored: cov?.db_total_seen ?? (chatId != null ? 0 : null),
          storedActive: cov?.db_active ?? (chatId != null ? 0 : null),
          storedLeft: cov?.db_left ?? (chatId != null ? 0 : null),
        });
      }
    }
    return out;
  }, [users, channelsByOwner, audienceByChat]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return rows.slice(0, 120);
    return rows
      .filter((r) =>
        `${r.customerName} ${r.customerHandle || ""} ${r.telegramId} ${r.portal || ""} ${r.channelLabel || ""}`
          .toLowerCase()
          .includes(needle),
      )
      .slice(0, 120);
  }, [rows, q]);

  async function actOnOrder(publicId: string, action: "approve" | "decline") {
    const key = action === "approve" ? publicId : `d:${publicId}`;
    const snapshot = orders;
    setBusy(key);
    setError(null);
    setOrders((prev) => prev.filter((o) => o.public_id !== publicId));
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(publicId)}/${action}`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `${action} failed`);
      setBusy(null);
    } catch (e: any) {
      setOrders(snapshot);
      setError(e?.message || "Action failed");
      setBusy(null);
    }
  }

  const stats = overview.stats || {};
  const online = Boolean(overview.poller?.running);
  const pendingCount = orders.length;
  const totalChannels = stats.verified_channels ?? overview.audience?.channels?.length ?? 0;
  const totalPeople =
    stats.audience_rows ?? overview.audience?.ledger?.people_rows ?? 0;
  const peopleActive =
    stats.audience_active ?? overview.audience?.ledger?.people_active ?? 0;
  const peopleLeft =
    stats.audience_left ?? overview.audience?.ledger?.people_left ?? Math.max(0, totalPeople - peopleActive);
  const trackerChannels = overview.tracker?.channels || [];
  const trackerToday = trackerChannels.reduce((n, c) => n + (c.today_added || 0), 0);
  const trackerYesterday = trackerChannels.reduce((n, c) => n + (c.yesterday_added || 0), 0);
  const staleProtection = (overview.audience?.channels || []).filter(
    (c) => c.protection_bot_in_channel === false
  );

  function hrefFor(r: Row) {
    return r.chatId != null ? `/channels/${r.chatId}` : `/users/${r.telegramId}`;
  }

  return (
    <div className="space-y-6 sm:space-y-7">
      <div className="flex flex-wrap items-center gap-2.5 text-[13px] text-ink-soft">
        <span
          className={`inline-block h-2 w-2 rounded-full ${online ? "bg-accent" : "bg-danger"}`}
          aria-hidden
        />
        <span>
          @{overview.bot?.username || "bot"}
          <span className="text-ink-faint"> · {online ? "Online" : "Offline"}</span>
        </span>
      </div>

      {error ? (
        <p className="rounded-xl border border-danger-soft bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {staleProtection.length > 0 ? (
        <p className="rounded-xl border border-danger-soft bg-danger-soft px-4 py-3 text-sm text-danger">
          Protection bot is not in {staleProtection.map((c) => c.title || c.chat_id).join(", ")}.
          New joins there are stored by the join tracker until the protection bot is added back as admin.
        </p>
      ) : null}

      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        {[
          { label: "Pending", value: pendingCount, highlight: pendingCount > 0 },
          { label: "Customers", value: stats.customers ?? users.length },
          { label: "Total channels", value: totalChannels },
          {
            label: "People in DB",
            value: totalPeople,
            hint: `${peopleActive} current · ${peopleLeft} left`,
          },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-line bg-white px-4 py-3.5"
          >
            <p className="text-[11px] text-ink-faint">{s.label}</p>
            <p
              className={`font-display mt-1 text-2xl font-semibold tracking-tight ${
                s.highlight ? "text-accent" : "text-ink"
              }`}
            >
              {s.value}
            </p>
            {"hint" in s && s.hint ? (
              <p className="mt-0.5 text-[11px] text-ink-faint">{s.hint}</p>
            ) : null}
          </div>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
          <h2 className="font-display text-base font-semibold tracking-tight sm:text-lg">
            Payments
          </h2>
          {pendingCount > 0 ? (
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
              {pendingCount} waiting
            </span>
          ) : null}
        </div>
        {orders.length === 0 ? (
          <p className="px-4 py-8 text-sm text-ink-faint sm:px-5">No payments to approve.</p>
        ) : (
          <ul className="divide-y divide-line">
            {orders.map((o, i) => (
              <li
                key={o.public_id}
                className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5 ${
                  i % 2 === 1 ? "bg-bg/50" : ""
                }`}
              >
                <div className="min-w-0">
                  <p className="font-medium text-ink">{o.full_name || "Customer"}</p>
                  <p className="mt-0.5 text-xs text-ink-faint">
                    {o.plan_label} · {o.expected_amount_usdt} USDT · {formatShortDate(o.submitted_at)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={busy === `d:${o.public_id}` || busy === o.public_id}
                    onClick={() => actOnOrder(o.public_id, "decline")}
                    className="rounded-full border border-line px-3.5 py-1.5 text-sm text-ink-soft transition hover:border-ink/25 disabled:opacity-60"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    disabled={busy === o.public_id || busy === `d:${o.public_id}`}
                    onClick={() => actOnOrder(o.public_id, "approve")}
                    className="rounded-full bg-accent px-3.5 py-1.5 text-sm font-semibold text-white shadow-[0_12px_28px_-14px_rgba(13,122,95,0.7)] transition hover:brightness-110 disabled:opacity-60"
                  >
                    Approve
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {overview.tracker?.ok ? (
        <section className="overflow-hidden rounded-2xl border border-line bg-white">
          <div className="border-b border-line px-4 py-3.5 sm:px-5">
            <h2 className="font-display text-base font-semibold tracking-tight sm:text-lg">
              Join tracker
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-faint">
              Live joins from @ChannelLedgerBot · today {trackerToday.toLocaleString("en-US")} · yesterday{" "}
              {trackerYesterday.toLocaleString("en-US")} · stored{" "}
              {(overview.tracker.ledger?.people ?? 0).toLocaleString("en-US")}
            </p>
          </div>
          <ul>
            {trackerChannels.map((c, i) => (
              <li key={c.chat_id} className="border-b border-line/60 last:border-b-0">
                <Link
                  href={`/tracker/${c.chat_id}`}
                  prefetch
                  className={`flex items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-accent-soft/40 sm:px-5 ${
                    i % 2 === 1 ? "bg-bg/40" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{c.title || c.chat_id}</p>
                    <p className="text-xs text-ink-faint">
                      today {Number(c.today_added || 0).toLocaleString("en-US")} · yesterday{" "}
                      {Number(c.yesterday_added || 0).toLocaleString("en-US")}
                    </p>
                  </div>
                  <p className="tabular-nums text-sm text-ink">
                    {Number(c.total || 0).toLocaleString("en-US")} stored
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : overview.tracker?.error ? (
        <p className="rounded-xl border border-danger-soft bg-danger-soft px-4 py-3 text-sm text-danger">
          {overview.tracker.error}
        </p>
      ) : null}

      {/* One merged table: customer + channel coverage */}
      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="font-display text-base font-semibold tracking-tight sm:text-lg">
              Customers & channels
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-faint">
              Open a channel for daily adds and live Telegram count.
            </p>
          </div>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search…"
            className="w-full max-w-xs rounded-full border border-line bg-bg px-3.5 py-1.5 text-sm outline-none ring-accent placeholder:text-ink-faint focus:ring-2 sm:w-52"
          />
        </div>

        {overview.audience?.error ? (
          <p className="border-b border-line px-4 py-3 text-sm text-danger sm:px-5">
            {overview.audience.error}
          </p>
        ) : null}

        {filtered.length === 0 ? (
          <p className="px-4 py-8 text-sm text-ink-faint sm:px-5">Nothing to show.</p>
        ) : (
          <>
            <div className="hidden border-b border-line bg-bg/40 px-5 py-2.5 text-[11px] text-ink-faint md:grid md:grid-cols-[1.3fr_1fr_0.8fr_0.7fr_1.1fr_7.5rem] md:gap-3">
              <span>Customer</span>
              <span>Channel</span>
              <span>Plan</span>
              <span>Status</span>
              <span>Stored (DB)</span>
              <span className="text-right"> </span>
            </div>
            <ul>
              {filtered.map((r, i) => (
                <li key={r.key} className="border-b border-line/60 last:border-b-0">
                  <Link
                    href={hrefFor(r)}
                    prefetch
                    className={`flex items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-accent-soft/40 sm:px-5 md:grid md:grid-cols-[1.3fr_1fr_0.8fr_0.7fr_1.1fr_7.5rem] md:gap-3 ${
                      i % 2 === 1 ? "bg-bg/40" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{r.customerName}</p>
                      <p className="truncate text-xs text-ink-faint">
                        {r.customerHandle || `ID ${r.telegramId}`}
                        {r.portal ? ` · ${r.portal}` : ""}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-ink-faint md:hidden">
                        {r.channelLabel || "No channel"} · {r.plan}
                      </p>
                    </div>
                    <p className="hidden truncate text-sm text-ink-soft md:block">
                      {r.channelLabel || "—"}
                    </p>
                    <p className="hidden text-sm text-ink-soft md:block">{r.plan}</p>
                    <p
                      className={`hidden text-sm font-medium capitalize md:block ${statusTone(r.status)}`}
                    >
                      {r.status || "—"}
                    </p>
                    <p className="hidden tabular-nums text-sm text-ink md:block">
                      {r.chatId != null ? (
                        <>
                          {r.stored ?? 0}
                          {r.storedLeft ? (
                            <span className="ml-1 text-xs text-ink-faint">
                              ({r.storedActive ?? 0} now · {r.storedLeft} left)
                            </span>
                          ) : null}
                        </>
                      ) : (
                        "—"
                      )}
                    </p>
                    <span className="shrink-0 rounded-full border border-line px-3 py-1 text-xs font-medium text-ink-soft md:justify-self-end">
                      {r.chatId != null ? "View list" : "Open"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
