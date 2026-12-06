"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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
  db_active?: number;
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
      people_bot_started?: number;
      chats_tracked?: number;
    };
    channels?: AudienceChannel[];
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
  const router = useRouter();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tipHours, setTipHours] = useState(
    String(overview.settings?.tip_ttl_hours ?? 4)
  );
  const orders = overview.pending_orders || [];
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
          stored: cov?.db_active ?? (chatId != null ? 0 : null),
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

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setError(null);
    try {
      await fn();
      setBusy(null);
      router.refresh();
    } catch (e: any) {
      setError(e?.message || "Action failed");
      setBusy(null);
    }
  }

  async function approveOrder(publicId: string) {
    const res = await fetch(`/api/orders/${encodeURIComponent(publicId)}/approve`, {
      method: "POST",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Approve failed");
  }

  async function declineOrder(publicId: string) {
    const res = await fetch(`/api/orders/${encodeURIComponent(publicId)}/decline`, {
      method: "POST",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Decline failed");
  }

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  async function saveTipTtl() {
    const hours = Math.min(168, Math.max(1, Math.floor(Number(tipHours) || 4)));
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tip_ttl_hours: hours }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Save failed");
    setTipHours(String(data.settings?.tip_ttl_hours ?? hours));
  }

  const stats = overview.stats || {};
  const online = Boolean(overview.poller?.running);
  const pendingCount = orders.length;
  const totalChannels = stats.verified_channels ?? overview.audience?.channels?.length ?? 0;
  const totalPeople =
    stats.audience_active ?? overview.audience?.ledger?.people_active ?? 0;
  const peopleEver = overview.audience?.ledger?.people_rows ?? totalPeople;

  function openRow(r: Row) {
    if (r.chatId != null) router.push(`/channels/${r.chatId}`);
    else router.push(`/users/${r.telegramId}`);
  }

  return (
    <div className="space-y-6 sm:space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-[13px] text-ink-soft sm:text-sm">
          <span
            className={`inline-block h-2 w-2 rounded-full ${online ? "bg-accent" : "bg-danger"}`}
            aria-hidden
          />
          <span>
            @{overview.bot?.username || "bot"}
            <span className="text-ink-faint"> · {online ? "Online" : "Offline"}</span>
          </span>
        </div>
        <button
          type="button"
          onClick={logout}
          className="rounded-full border border-line px-3.5 py-1.5 text-[13px] text-ink-soft transition hover:border-line-strong hover:text-ink"
        >
          Sign out
        </button>
      </div>

      {error ? (
        <p className="rounded-xl border border-danger-soft bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      ) : null}

      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        {[
          { label: "Pending", value: pendingCount, highlight: pendingCount > 0 },
          { label: "Customers", value: stats.customers ?? users.length },
          { label: "Total channels", value: totalChannels },
          { label: "People in DB", value: totalPeople, hint: peopleEver !== totalPeople ? `${peopleEver} ever seen` : null },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-line bg-white px-4 py-3.5">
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

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-3.5 sm:px-5">
        <div>
          <p className="font-medium text-ink">Tip auto-delete</p>
          <p className="text-[13px] text-ink-faint">
            Remove channel teaser + stored tip after this many hours. Swept every 30 min.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={1}
            max={168}
            value={tipHours}
            onChange={(e) => setTipHours(e.target.value)}
            className="w-20 rounded-full border border-line bg-bg px-3 py-1.5 text-sm tabular-nums outline-none ring-accent focus:ring-2"
          />
          <span className="text-sm text-ink-faint">hours</span>
          <button
            type="button"
            disabled={busy === "ttl"}
            onClick={() => run("ttl", saveTipTtl)}
            className="rounded-full bg-ink px-3.5 py-1.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy === "ttl" ? "…" : "Save"}
          </button>
        </div>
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
                    onClick={() => run(`d:${o.public_id}`, () => declineOrder(o.public_id))}
                    className="rounded-full border border-line px-3.5 py-1.5 text-sm text-ink-soft disabled:opacity-60"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    disabled={busy === o.public_id || busy === `d:${o.public_id}`}
                    onClick={() => run(o.public_id, () => approveOrder(o.public_id))}
                    className="rounded-full bg-accent px-3.5 py-1.5 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {busy === o.public_id ? "…" : "Approve"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* One merged table: customer + channel coverage */}
      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="font-display text-base font-semibold tracking-tight sm:text-lg">
              Customers & channels
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-faint">
              Open a channel row for member list and live totals.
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

        <ul className="md:hidden">
          {filtered.length === 0 ? (
            <li className="px-4 py-8 text-sm text-ink-faint">Nothing to show.</li>
          ) : (
            filtered.map((r, i) => (
              <li key={r.key}>
                <button
                  type="button"
                  onClick={() => openRow(r)}
                  className={`flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition active:bg-accent-soft/40 ${
                    i % 2 === 1 ? "bg-bg/50" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{r.customerName}</p>
                    <p className="text-xs text-ink-faint">
                      {r.channelLabel || "No channel"} · {r.plan}
                    </p>
                    {r.chatId != null ? (
                      <p className="mt-1 text-xs text-ink-soft">
                        TG {r.telegramCount ?? "—"} · Stored {r.stored ?? 0}
                      </p>
                    ) : null}
                  </div>
                  <span className={`shrink-0 text-xs font-medium capitalize ${statusTone(r.status)}`}>
                    {r.status || "—"}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-bg/40 text-[11px] text-ink-faint">
                <th className="px-5 py-2.5 font-medium">Customer</th>
                <th className="px-3 py-2.5 font-medium">Channel</th>
                <th className="px-3 py-2.5 font-medium">Plan</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Telegram</th>
                <th className="px-5 py-2.5 font-medium">Stored</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-ink-faint">
                    Nothing to show.
                  </td>
                </tr>
              ) : (
                filtered.map((r, i) => (
                  <tr
                    key={r.key}
                    onClick={() => openRow(r)}
                    className={`cursor-pointer border-b border-line/60 transition hover:bg-accent-soft/35 ${
                      i % 2 === 1 ? "bg-bg/40" : ""
                    }`}
                  >
                    <td className="px-5 py-3">
                      <p className="font-medium text-ink">{r.customerName}</p>
                      <p className="text-xs text-ink-faint">
                        {r.customerHandle || `ID ${r.telegramId}`}
                        {r.portal ? ` · ${r.portal}` : ""}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-ink-soft">
                      {r.channelLabel || <span className="text-ink-faint">—</span>}
                    </td>
                    <td className="px-3 py-3 text-ink-soft">{r.plan}</td>
                    <td className={`px-3 py-3 font-medium capitalize ${statusTone(r.status)}`}>
                      {r.status || "—"}
                    </td>
                    <td className="px-3 py-3 tabular-nums text-ink">
                      {r.chatId != null ? r.telegramCount ?? "—" : "—"}
                    </td>
                    <td className="px-5 py-3 tabular-nums text-ink">
                      {r.chatId != null ? r.stored ?? 0 : "—"}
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
