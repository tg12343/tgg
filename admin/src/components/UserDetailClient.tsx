"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatShortDate } from "@/lib/plan";
import { CUSTOM_PLAN, PLANS } from "@/lib/brand";

type Props = {
  data: {
    user: Record<string, any>;
    portal?: { username: string; password: string } | null;
    orders?: Array<Record<string, any>>;
  };
};

function planName(code?: string | null) {
  const all = [...PLANS, CUSTOM_PLAN];
  return all.find((p) => p.code === code)?.name || code || "—";
}

function channelLabel(ch: any): string {
  const title = String(ch.title || "").trim();
  if (title && !/^private_/i.test(title)) return title;
  const user = String(ch.username || "").replace(/^@/, "");
  if (user && !/^private_/i.test(user)) return `@${user}`;
  return "Private channel";
}

export function UserDetailClient({ data }: { data: Props["data"] }) {
  const router = useRouter();
  const u = data.user;
  const channels = Array.isArray(u.channels) ? u.channels : [];
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showPass, setShowPass] = useState(false);
  const blocked = String(u.plan_status || "").toLowerCase() === "blocked";
  const needsApprove =
    u.payment_status === "pending" || u.plan_status === "pending_payment";

  async function approve() {
    setBusy("approve");
    setError(null);
    // Navigate away immediately — API finishes DM in background
    const req = fetch(`/api/users/${u.telegram_id}/mark-paid`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    router.push("/");
    router.refresh();
    try {
      const res = await req;
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Approve failed");
    } catch (e: any) {
      setError(e?.message || "Failed");
      setBusy(null);
    }
  }

  async function setBlocked(next: boolean) {
    setBusy("block");
    setError(null);
    try {
      const res = await fetch(`/api/users/${u.telegram_id}/block`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blocked: next }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Update failed");
      router.refresh();
    } catch (e: any) {
      setError(e?.message || "Failed");
    }
    setBusy(null);
  }

  return (
    <div className="space-y-5">
      {error ? (
        <p className="rounded-xl border border-danger-soft bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {blocked ? (
        <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
          This customer is blocked — portal & protection are off.
        </p>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Plan", value: planName(u.selected_plan) },
          {
            label: "Status",
            value: String(u.plan_status || "—"),
            tone: blocked ? "text-danger" : u.plan_status === "active" ? "text-accent" : "",
          },
          { label: "Payment", value: String(u.payment_status || "—") },
          {
            label: "Valid until",
            value: formatShortDate(u.plan_expires_at),
          },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl border border-line bg-white px-4 py-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-ink-faint">{card.label}</p>
            <p className={`mt-1 text-sm font-semibold capitalize text-ink ${card.tone || ""}`}>
              {card.value}
            </p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-line bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold">Customer</h2>
            <p className="mt-1 text-sm text-ink">
              <span className="font-semibold">{u.first_name || "—"}</span>
              {u.username ? <span className="text-ink-soft"> · @{u.username}</span> : null}
            </p>
            <p className="mt-0.5 text-xs text-ink-faint">Telegram ID {u.telegram_id}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {needsApprove && !blocked ? (
              <button
                type="button"
                disabled={busy === "approve"}
                onClick={approve}
                className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {busy === "approve" ? "…" : "Approve & send login"}
              </button>
            ) : null}
            <button
              type="button"
              disabled={busy === "block"}
              onClick={() => setBlocked(!blocked)}
              className={`rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-60 ${
                blocked
                  ? "bg-ink text-white"
                  : "border border-danger/30 bg-danger-soft text-danger"
              }`}
            >
              {busy === "block" ? "…" : blocked ? "Unblock" : "Block"}
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-white p-5">
        <h2 className="font-display text-lg font-semibold">Portal login</h2>
        {data.portal ? (
          <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-sm">
            <span>
              <span className="text-ink-faint">user </span>
              <span className="font-semibold text-accent">{data.portal.username}</span>
            </span>
            <span>
              <span className="text-ink-faint">pass </span>
              {showPass ? data.portal.password : "••••••••"}
            </span>
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-ink-soft"
            >
              {showPass ? "Hide" : "Show"}
            </button>
          </div>
        ) : (
          <p className="mt-2 text-sm text-ink-soft">Not issued yet.</p>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="border-b border-line px-5 py-3">
          <h2 className="font-display text-lg font-semibold">Channels</h2>
        </div>
        <ul>
          {channels.length === 0 ? (
            <li className="px-5 py-5 text-sm text-ink-soft">No channels.</li>
          ) : (
            channels.map((ch: any, i: number) => (
              <li
                key={i}
                className={`flex items-center justify-between gap-3 px-5 py-3 text-sm ${
                  i % 2 === 1 ? "bg-bg/70" : "bg-white"
                }`}
              >
                <div>
                  {ch.chat_id ? (
                    <Link
                      href={`/channels/${ch.chat_id}`}
                      prefetch
                      className="font-medium text-ink hover:text-accent"
                    >
                      {channelLabel(ch)}
                    </Link>
                  ) : (
                    <p className="font-medium text-ink">{channelLabel(ch)}</p>
                  )}
                  <p className="text-xs text-ink-faint">
                    {ch.chat_id ? `ID ${ch.chat_id}` : "No chat ID"}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase ${
                    ch.status === "verified"
                      ? "bg-accent-soft text-accent"
                      : ch.status === "detected"
                        ? "bg-amber-50 text-amber-800"
                        : "bg-bg text-ink-soft"
                  }`}
                >
                  {ch.status === "verified" ? "Active" : ch.status || "pending"}
                </span>
              </li>
            ))
          )}
        </ul>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="border-b border-line px-5 py-3">
          <h2 className="font-display text-lg font-semibold">Orders</h2>
        </div>
        <ul>
          {(data.orders || []).length === 0 ? (
            <li className="px-5 py-5 text-sm text-ink-soft">No orders.</li>
          ) : (
            (data.orders || []).map((o, i) => (
              <li
                key={o.public_id}
                className={`px-5 py-3 text-sm ${i % 2 === 1 ? "bg-bg/70" : "bg-white"}`}
              >
                <p className="font-medium text-ink">
                  {o.plan_label} · {o.expected_amount_usdt} USDT ·{" "}
                  <span className="capitalize">{o.status}</span>
                </p>
                <p className="text-xs text-ink-faint">
                  {o.public_id} · {formatShortDate(o.created_at || o.submitted_at)}
                </p>
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}
