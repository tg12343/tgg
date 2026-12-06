"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { formatShortDate } from "@/lib/plan";
import { BRAND, CUSTOM_PLAN, PLANS } from "@/lib/brand";
import { CHANNEL_SETUP_POINTS } from "@/lib/channelSetup";

type Channel = {
  username?: string;
  title?: string | null;
  status?: string | null;
  chat_id?: number | null;
};

type Account = {
  username: string;
  telegram_id: number;
  telegram_username?: string | null;
  first_name?: string | null;
  selected_plan?: string | null;
  plan_status?: string | null;
  payment_status?: string | null;
  plan_started_at?: string | null;
  plan_expires_at?: string | null;
  days_remaining?: number | null;
  active?: boolean;
  channel_slots?: number | null;
  channels?: Channel[];
  paid_at?: string | null;
};

function planMeta(code?: string | null, slotFallback?: number | null) {
  const all = [...PLANS, CUSTOM_PLAN];
  const found = all.find((p) => p.code === code);
  const fromDb = Number(slotFallback) || 0;
  if (found && found.code !== "custom") {
    // Prefer DB slots when set (custom upgrades / order channel_count)
    const slots = fromDb > 0 ? fromDb : found.channels;
    return { name: found.name, slots };
  }
  const n = fromDb || Number(found?.channels) || 1;
  return { name: n === 1 ? "1 Channel" : `${n} Channels`, slots: n };
}

function channelLabel(ch: Channel, index: number): string {
  if (ch.title && !/^private_/i.test(String(ch.title))) return String(ch.title);
  if (ch.username && !/^private_/i.test(String(ch.username))) return `@${ch.username}`;
  return `Channel ${index + 1}`;
}

function formatTgHandle(username?: string | null): string | null {
  const u = String(username || "")
    .replace(/^@+/, "")
    .trim();
  if (!u || /^private_/i.test(u) || /^\d+$/.test(u)) return null;
  return `@${u}`;
}

function addChannelBotUrl() {
  const bot = BRAND.botUsername.replace(/^@/, "");
  return `https://t.me/${bot}?start=addchannel`;
}

export function PortalDashboard({ account }: { account: Account }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [channels, setChannels] = useState<Channel[]>(account.channels || []);

  useEffect(() => {
    setChannels(account.channels || []);
  }, [account.channels]);

  const plan = planMeta(account.selected_plan, account.channel_slots);
  const activeCount = channels.filter((c) => c.status === "verified").length;
  const detectedCount = channels.filter((c) => c.status === "detected").length;
  const used = channels.filter(
    (c) => c.status === "verified" || c.status === "detected" || c.status === "pending",
  ).length;
  const slotsLeft = Math.max(0, plan.slots - used);
  const fullName = String(account.first_name || "").trim() || "—";
  const tgHandle = formatTgHandle(account.telegram_username);

  const refresh = useCallback(() => {
    router.refresh();
  }, [router]);

  // Soft poll while waiting for bot detection
  useEffect(() => {
    if (detectedCount > 0 || !account.active) return;
    const id = window.setInterval(() => refresh(), 8000);
    return () => window.clearInterval(id);
  }, [detectedCount, account.active, refresh]);

  // Returning from Telegram add-channel popup / in-app browser — refresh without logout
  useEffect(() => {
    const onShow = () => refresh();
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) refresh();
    };
    window.addEventListener("focus", onShow);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") onShow();
    });
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("focus", onShow);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [refresh]);

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  async function confirmChannel(chatId: number) {
    setBusy(`confirm:${chatId}`);
    setMsg("");
    try {
      const res = await fetch("/api/channels/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || "Confirm failed");
      setMsg("Channel activated — protection is on.");
      if (Array.isArray(data.channels)) setChannels(data.channels);
      router.refresh();
    } catch (e: any) {
      setMsg(e?.message || "Confirm failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm text-ink">
            <span className="font-semibold">{fullName}</span>
            {tgHandle ? <span className="text-ink-soft"> · {tgHandle}</span> : null}
          </p>
          <p className="mt-0.5 text-[12px] text-ink-faint">
            Portal login · <span className="font-medium text-ink-soft">{account.username}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="shrink-0 rounded-full border border-line px-3 py-2 text-[13px] text-ink-soft hover:bg-white sm:px-4 sm:text-sm"
        >
          Sign out
        </button>
      </div>

      <section className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        {[
          {
            label: "Plan",
            value: plan.name,
            hint: account.active ? "Active" : account.plan_status || "Inactive",
          },
          {
            label: "Slots",
            value: `${activeCount + detectedCount} / ${plan.slots}`,
            hint: slotsLeft > 0 ? `${slotsLeft} left` : "Full",
          },
          {
            label: "Valid until",
            value:
              account.days_remaining == null
                ? "—"
                : account.days_remaining <= 0
                  ? "Expired"
                  : formatShortDate(account.plan_expires_at),
            hint:
              account.days_remaining != null && account.days_remaining > 0
                ? `${account.days_remaining} days left`
                : "—",
          },
          {
            label: "Payment",
            value: account.payment_status === "paid" ? "Paid" : account.payment_status || "—",
            hint: account.paid_at ? formatShortDate(account.paid_at) : "—",
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-line bg-white px-3 py-3 shadow-[0_12px_40px_-32px_rgba(10,10,10,0.35)] sm:px-4 sm:py-4"
          >
            <p className="text-[9px] uppercase tracking-[0.14em] text-ink-faint sm:text-[10px]">
              {card.label}
            </p>
            <p className="font-display mt-1 text-lg font-semibold tracking-tight sm:text-xl">
              {card.value}
            </p>
            <p className="mt-1 text-[11px] text-ink-soft sm:text-xs">{card.hint}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-line bg-white/90 p-4 shadow-[0_18px_48px_-30px_rgba(10,10,10,0.28)] backdrop-blur-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <h2 className="font-display text-lg font-semibold tracking-tight sm:text-xl">
            Your channels
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={refresh}
              className="rounded-full border border-line px-3 py-2 text-[12px] font-semibold text-ink-soft transition hover:border-ink/25 hover:text-ink"
            >
              Refresh
            </button>
            {account.active && slotsLeft > 0 ? (
              <a
                href={addChannelBotUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-accent px-3.5 py-2.5 text-[13px] font-semibold text-white shadow-[0_12px_28px_-14px_rgba(13,122,95,0.7)] transition hover:brightness-110 touch-manipulation sm:px-4 sm:text-sm"
              >
                Add channel
              </a>
            ) : (
              <span className="rounded-full bg-ink/15 px-3.5 py-2 text-[13px] font-semibold text-ink/40 sm:px-4 sm:text-sm">
                {account.active ? "Slots full" : "Add channel"}
              </span>
            )}
          </div>
        </div>

        {account.active && slotsLeft > 0 ? (
          <div className="mt-4 rounded-xl border border-accent/15 bg-accent-soft/40 px-3.5 py-3 sm:px-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-accent">
              Before you add the bot
            </p>
            <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[12px] leading-snug text-ink-soft sm:text-[13px]">
              {CHANNEL_SETUP_POINTS.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ol>
            <p className="mt-3 text-[12px] text-ink-soft">
              Then tap <span className="font-medium text-ink">Add channel</span>, add the bot in
              Telegram, and come back to confirm.
            </p>
          </div>
        ) : null}

        {channels.length === 0 && !(account.active && slotsLeft > 0) ? (
          <p className="mt-4 text-sm text-ink-soft">
            Tap <span className="font-medium text-ink">Add channel</span>, add the bot in Telegram,
            then come back and confirm.
          </p>
        ) : null}

        {!account.active ? (
          <p className="mt-3 text-xs text-danger">Plan must be active to connect channels.</p>
        ) : null}
        {msg ? <p className="mt-3 text-xs text-ink-soft">{msg}</p> : null}

        <ul className={`${channels.length ? "mt-4" : "mt-2"} divide-y divide-line`}>
          {channels.map((ch, i) => {
            const chatId = ch.chat_id ? Number(ch.chat_id) : null;
            const isDetected = ch.status === "detected";
            const isActive = ch.status === "verified";
            return (
              <li
                key={`${ch.username || chatId || i}-${i}`}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium text-ink">{channelLabel(ch, i)}</p>
                  <p className="mt-0.5 text-xs text-ink-faint">
                    {isActive
                      ? "Protection on"
                      : isDetected
                        ? "Ready to activate"
                        : "Waiting for bot"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {isActive ? (
                    <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent">
                      Active
                    </span>
                  ) : isDetected && chatId ? (
                    <button
                      type="button"
                      disabled={busy === `confirm:${chatId}`}
                      onClick={() => confirmChannel(chatId)}
                      className="rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {busy === `confirm:${chatId}` ? "…" : "Confirm"}
                    </button>
                  ) : (
                    <span className="rounded-full bg-bg px-2.5 py-1 text-xs text-ink-soft">
                      Pending
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rounded-2xl border border-line bg-white p-5">
        <h2 className="font-display text-lg font-semibold tracking-tight">Need more channels?</h2>
        <p className="mt-1 text-sm text-ink-soft">Upgrade on the website or message support.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a
            href={process.env.NEXT_PUBLIC_LANDING_URL || "https://tgprotection.com"}
            className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white"
          >
            Upgrade plan
          </a>
          <a
            href={BRAND.contactTelegramUrl}
            className="rounded-full border border-line px-4 py-2 text-sm text-ink-soft"
          >
            Contact support
          </a>
        </div>
      </section>

      <section className="rounded-2xl border border-dashed border-line bg-transparent px-4 py-4 sm:px-5">
        <h2 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
          Disclaimer · channel setup
        </h2>
        <ul className="mt-2 space-y-1 text-[11px] leading-snug text-ink-faint sm:text-xs">
          {CHANNEL_SETUP_POINTS.map((point) => (
            <li key={`disc-${point}`}>· {point}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
