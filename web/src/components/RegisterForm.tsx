"use client";

import { BrandMark } from "@/components/BrandMark";
import {
  BRAND,
  CUSTOM_PLAN,
  PLANS,
  formatUsd,
  priceForChannels,
  type PlanCode,
} from "@/lib/brand";
import {
  bareTronAddress,
  makeUniqueUsdtAmountBrowser,
  tronUsdtQrPayload,
} from "@/lib/checkoutAmountBrowser";
import {
  formatTelegramIdentity,
  parseTelegramIdentity,
} from "@/lib/telegramIdentity";
import { useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useMemo, useState, type FormEvent } from "react";

const ALL = [...PLANS, CUSTOM_PLAN] as const;
const field =
  "mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-ink outline-none placeholder:text-ink-faint/80 focus:border-accent";
const labelCls = "text-[11px] font-semibold tracking-wide text-ink-soft uppercase";
const PAY_ADDRESS = (process.env.NEXT_PUBLIC_PAYMENT_TRC20_ADDRESS || "").trim();
const PAY_NETWORK = (process.env.NEXT_PUBLIC_PAYMENT_NETWORK || "USDT · TRC20").trim();

type Step = "details" | "pay";

type Draft = {
  name: string;
  telegramId: string;
  plan: PlanCode;
  planLabel: string;
  amount: number;
  expectedAmountUsdt: string;
  channelCount: number;
};

function resolvePlan(raw: string | null): PlanCode {
  if (raw === "1ch" || raw === "3ch" || raw === "5ch" || raw === "10ch" || raw === "custom")
    return raw;
  return "3ch";
}

function firstName(full: string): string {
  const part = full.trim().split(/\s+/)[0];
  return part || full.trim();
}

function cleanText(v: string): string {
  const t = v.replace(/[\u2013\u2014\u2212]/g, "-").trim();
  if (!t || t === "-" || t === "—" || t === "–") return "";
  return t;
}

function cleanTg(v: string): string {
  const parsed = parseTelegramIdentity(v);
  return parsed?.stored || cleanText(v).replace(/^@+/, "");
}

function formatTg(v: string): string {
  return formatTelegramIdentity(v);
}

function clearCheckoutMemory() {
  try {
    localStorage.removeItem("tgp_checkout_v1");
    localStorage.removeItem("tgp_checkout_v2");
    sessionStorage.removeItem("tgp_order_id");
  } catch {
    /* ignore */
  }
}

export function RegisterForm() {
  const params = useSearchParams();
  const initial = resolvePlan(params.get("plan"));

  const [step, setStep] = useState<Step>("details");
  const [plan, setPlan] = useState<PlanCode>(initial);
  const [name, setName] = useState("");
  const [telegramId, setTelegramId] = useState("");
  const [customCount, setCustomCount] = useState(4);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirmedId, setConfirmedId] = useState(false);

  // Hard refresh / full load → never restore old checkout (supports buying 2+ accounts).
  useEffect(() => {
    const nav = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    if (!nav || nav.type === "reload" || nav.type === "navigate") {
      clearCheckoutMemory();
    }
  }, []);

  const selected = useMemo(() => ALL.find((p) => p.code === plan) ?? PLANS[1], [plan]);
  const slotCount = plan === "custom" ? customCount : selected.channels;
  const amount = useMemo(() => {
    if (plan === "custom") return priceForChannels(customCount);
    return selected.amount;
  }, [plan, customCount, selected.amount]);

  // Unique amount — client-only (avoids SSR hydration mismatch from Math.random)
  const [previewAmount, setPreviewAmount] = useState("");
  useEffect(() => {
    setPreviewAmount(makeUniqueUsdtAmountBrowser(amount));
  }, [amount]);

  function onPlanChange(next: PlanCode) {
    setPlan(next);
    setError("");
  }

  function onDetailsSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const cleanName = cleanText(name);
    const parsedTg = parseTelegramIdentity(telegramId);
    if (!cleanName || cleanName.length < 2) {
      setError("Enter your full name.");
      return;
    }
    if (!parsedTg) {
      setError("Enter your Telegram @username or t.me link (e.g. @username or t.me/username).");
      return;
    }
    const tg = parsedTg.stored;
    if (plan === "custom" && (customCount < 1 || customCount > 50)) {
      setError("Enter a channel count between 1 and 50.");
      return;
    }
    if (amount <= 0) {
      setError("Choose a valid channel count.");
      return;
    }

    const expectedAmountUsdt = makeUniqueUsdtAmountBrowser(amount);
    const next: Draft = {
      name: cleanName,
      telegramId: tg,
      plan,
      planLabel: plan === "custom" ? `Custom · ${slotCount} channels` : selected.name,
      amount,
      expectedAmountUsdt,
      channelCount: slotCount,
    };
    setName(cleanName);
    setTelegramId(tg);
    setDraft(next);
    setConfirmedId(false);
    setStep("pay");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="mt-4">
      <StepDots step={step} />

      {step === "details" ? (
        <form
          onSubmit={onDetailsSubmit}
          className="mt-4 space-y-3.5 rounded-[1.25rem] border border-line bg-white p-4 shadow-[0_18px_48px_-36px_rgba(10,10,10,0.4)] md:p-6"
        >
          <label className="block">
            <span className={labelCls}>Plan</span>
            <select
              value={plan}
              onChange={(e) => onPlanChange(resolvePlan(e.target.value))}
              className={`${field} font-medium`}
            >
              {ALL.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name}
                  {p.amount > 0 ? ` — ${p.price}${p.period}` : " — choose channel count"}
                </option>
              ))}
            </select>
          </label>

          {plan === "custom" ? (
            <label className="block">
              <span className={labelCls}>How many channels?</span>
              <input
                type="number"
                min={1}
                max={50}
                value={customCount}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  const next = Number.isFinite(n) ? Math.min(50, Math.max(1, n)) : 1;
                  setCustomCount(next);
                }}
                className={field}
              />
            </label>
          ) : null}

          <label className="block">
            <span className={labelCls}>Full name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              placeholder="Your name"
              className={field}
            />
          </label>

          <label className="block">
            <span className={labelCls}>Your Telegram</span>
            <input
              value={telegramId}
              onChange={(e) => setTelegramId(e.target.value)}
              placeholder="@username or t.me/username"
              className={field}
              autoComplete="username"
            />
          </label>

          {error ? <p className="text-sm font-medium text-danger">{error}</p> : null}

          <div className="flex items-center justify-between gap-3 border-t border-line pt-3.5">
            <div>
              <p className="text-[11px] font-semibold text-ink-faint uppercase">Pay exactly</p>
              <p className="font-display text-xl font-bold text-ink">
                {previewAmount || `${amount}.xxxx`}{" "}
                <span className="text-sm font-semibold text-ink-soft">USDT</span>
              </p>
              <p className="text-[11px] text-ink-faint">Unique amount · plan {formatUsd(amount)}</p>
            </div>
            <button
              type="submit"
              disabled={!previewAmount}
              className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-ink/90 disabled:opacity-40"
            >
              Review & pay →
            </button>
          </div>
        </form>
      ) : draft ? (
        <PayStep
          draft={draft}
          confirmedId={confirmedId}
          onConfirmId={setConfirmedId}
          onBack={() => {
            setStep("details");
            setConfirmedId(false);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      ) : null}
    </div>
  );
}

function StepDots({ step }: { step: Step }) {
  return (
    <div className="flex items-center gap-2" aria-hidden>
      <span
        className={`h-1.5 rounded-full transition-all ${
          step === "details" ? "w-8 bg-accent" : "w-1.5 bg-ink/20"
        }`}
      />
      <span
        className={`h-1.5 rounded-full transition-all ${
          step === "pay" ? "w-8 bg-accent" : "w-1.5 bg-ink/20"
        }`}
      />
    </div>
  );
}

type PayOrder = {
  id: string;
  amountUsdt: string;
  address: string;
  network: string;
  demoWallet?: boolean;
  returningCustomer?: boolean;
};

function PayStep({
  draft,
  confirmedId,
  onConfirmId,
  onBack,
}: {
  draft: Draft;
  confirmedId: boolean;
  onConfirmId: (v: boolean) => void;
  onBack: () => void;
}) {
  const tgStored = cleanTg(draft.telegramId);
  const tg = formatTg(draft.telegramId);
  const address = PAY_ADDRESS;
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [order, setOrder] = useState<PayOrder | null>(null);
  const [syncError, setSyncError] = useState("");
  const [marking, setMarking] = useState(false);
  const [marked, setMarked] = useState(false);
  /** pay → submitting (loader) → connect (Start bot) */
  const [phase, setPhase] = useState<"pay" | "submitting" | "connect">("pay");
  const [botStartUrl, setBotStartUrl] = useState(
    `https://t.me/${BRAND.botUsername}?start=pay`,
  );
  const [openedBot, setOpenedBot] = useState(false);
  const [tappedStart, setTappedStart] = useState(false);
  const [markMsg, setMarkMsg] = useState("");
  const [copied, setCopied] = useState<"amount" | "address" | null>(null);
  const [savingOrder, setSavingOrder] = useState(true);
  const [retryKey, setRetryKey] = useState(0);

  const payAmount = order?.amountUsdt || draft.expectedAmountUsdt;
  /** Clipboard / display — never the QR URI query string. */
  const payAddress = bareTronAddress(order?.address || address);

  // Instant QR — Trust Wallet URI with USDT contract + exact amount.
  useEffect(() => {
    if (!payAddress || !payAmount) return;
    let cancelled = false;
    const payload = tronUsdtQrPayload(payAddress, payAmount);
    QRCode.toDataURL(payload, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#0a0a0a", light: "#ffffff" },
    }).then((url) => {
      if (!cancelled) setQrDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [payAddress, payAmount]);

  // Save order in Supabase. Retry-safe under React Strict Mode (no permanent synced lock).
  useEffect(() => {
    let cancelled = false;
    setSavingOrder(true);
    setSyncError("");
    (async () => {
      try {
        const res = await fetch("/api/checkout/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: draft.name,
            telegramId: tgStored,
            plan: draft.plan,
            planLabel: draft.planLabel,
            amount: draft.amount,
            preferredAmountUsdt: draft.expectedAmountUsdt,
            channelCount: draft.channelCount,
          }),
        });
        const json = (await res.json()) as {
          ok: boolean;
          error?: string;
          returningCustomer?: boolean;
          order?: PayOrder & { amountUsdt: string };
        };
        if (!res.ok || !json.ok || !json.order) {
          throw new Error(json.error || "Could not save order");
        }
        if (cancelled) return;
        setOrder({
          ...json.order,
          returningCustomer: Boolean(json.returningCustomer),
        });
        setSyncError("");
      } catch (e) {
        if (!cancelled) {
          setOrder(null);
          setSyncError(
            e instanceof Error
              ? e.message
              : "Order not saved — check wallet / web_orders, then retry",
          );
        }
      } finally {
        if (!cancelled) setSavingOrder(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [draft, tgStored, retryKey]);

  async function copy(text: string, kind: "amount" | "address") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      /* ignore */
    }
  }

  async function markPaid() {
    if (!order || !confirmedId) return;
    setMarking(true);
    setMarkMsg("");
    setPhase("submitting");
    try {
      const res = await fetch("/api/checkout/mark-paid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id, confirmedTelegram: true }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        message?: string;
        botStartUrl?: string;
        botUsername?: string;
      };
      if (!res.ok || !json.ok) throw new Error(json.error || "Could not mark payment");
      if (json.botStartUrl) setBotStartUrl(json.botStartUrl);
      setMarked(true);
      // Short beat so the loader feels intentional, then connect step
      await new Promise((r) => window.setTimeout(r, 700));
      setPhase("connect");
      setMarkMsg("");
    } catch (e) {
      setPhase("pay");
      setMarkMsg(e instanceof Error ? e.message : "Failed");
    } finally {
      setMarking(false);
    }
  }

  if (phase === "submitting") {
    return (
      <div className="relative mt-4 overflow-hidden rounded-[1.25rem] border border-line bg-white shadow-[0_22px_56px_-36px_rgba(10,10,10,0.45)]">
        <div className="flex min-h-[320px] flex-col items-center justify-center px-6 py-14 text-center">
          <div
            className="h-11 w-11 animate-spin rounded-full border-[3px] border-accent/20 border-t-accent"
            aria-hidden
          />
          <p className="font-display mt-5 text-lg font-bold tracking-tight text-ink">
            Submitting your payment…
          </p>
          <p className="mt-2 max-w-xs text-[13px] leading-relaxed text-ink-soft">
            Hang tight — next you’ll connect Telegram so we can send your login details.
          </p>
        </div>
      </div>
    );
  }

  if (phase === "connect") {
    const botAt = `@${BRAND.botUsername.replace(/^@/, "")}`;
    return (
      <div className="relative mt-4 overflow-hidden rounded-[1.25rem] border border-line shadow-[0_22px_56px_-36px_rgba(10,10,10,0.45)]">
        <div className="relative bg-[#0c1210] px-4 py-5 text-white md:px-6">
          <div
            className="pointer-events-none absolute -right-8 -top-8 h-40 w-40 rounded-full bg-accent/30 blur-3xl"
            aria-hidden
          />
          <div className="relative">
            <BrandMark className="text-white" />
            <div className="mt-4 flex h-10 w-10 items-center justify-center rounded-full bg-accent text-white">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path
                  d="M5 13l4 4L19 7"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <h2 className="font-display mt-3 text-2xl font-bold tracking-tight">
              Payment submitted
            </h2>
            <p className="mt-1 text-[13px] text-white/60">
              Last step — connect Telegram for {formatTg(tg)}
            </p>
          </div>
        </div>

        <div className="space-y-3.5 bg-white px-4 py-5 md:px-6">
          <p className="text-[14px] leading-snug text-ink-soft">
            Open the bot and tap <strong className="text-ink">Start</strong> so we can send your
            login details when payment is approved.
          </p>

          <a
            href={botStartUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpenedBot(true)}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#2AABEE] px-5 py-3.5 text-sm font-semibold text-white shadow-[0_16px_36px_-16px_rgba(42,171,238,0.85)] transition hover:brightness-105"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d="M12 0C5.37 0 0 5.37 0 12s5.37 12 12 12 12-5.37 12-12S18.63 0 12 0zm5.56 8.16-1.86 8.77c-.14.62-.5.77-1.02.48l-2.82-2.08-1.36 1.31c-.15.15-.28.28-.57.28l.2-2.85 5.18-4.68c.23-.2-.05-.31-.35-.12l-6.4 4.03-2.76-.86c-.6-.19-.61-.6.12-.89l10.8-4.16c.5-.19.94.12.76.77z" />
            </svg>
            Open {botAt} → Start
          </a>

          <label
            className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-3 transition ${
              tappedStart ? "border-accent/35 bg-accent-soft/70" : "border-line bg-white"
            }`}
          >
            <input
              type="checkbox"
              checked={tappedStart}
              onChange={(e) => setTappedStart(e.target.checked)}
              className="h-4 w-4 rounded border-line accent-[var(--accent)]"
            />
            <span className="text-[13px] text-ink-soft">
              I tapped <strong className="text-ink">Start</strong>
            </span>
          </label>

          {tappedStart ? (
            <p className="text-center text-[13px] font-medium text-accent">
              You’re set. Login arrives here after approval.
            </p>
          ) : openedBot ? (
            <p className="text-center text-[12px] text-ink-faint">
              Tap Start in Telegram, then check the box.
            </p>
          ) : (
            <p className="text-center text-[12px] text-ink-faint">Required to receive your login.</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative mt-4 overflow-hidden rounded-[1.25rem] border border-line shadow-[0_22px_56px_-36px_rgba(10,10,10,0.45)]">
      <div className="relative bg-[#0c1210] px-4 py-5 text-white md:px-6">
        <div
          className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-accent/25 blur-3xl"
          aria-hidden
        />
        <div className="relative flex items-start justify-between gap-3">
          <div>
            <BrandMark className="text-white" />
            <p className="mt-3 text-[15px] text-white/75">
              Hi, <span className="font-semibold text-white">{firstName(draft.name)}</span>
            </p>
            <h2 className="font-display mt-1 text-2xl font-bold tracking-tight">
              {payAmount} USDT
            </h2>
            <p className="mt-0.5 text-[13px] text-white/50">
              {draft.planLabel} · {PAY_NETWORK}
            </p>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="shrink-0 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[12px] font-semibold text-white/80"
          >
            ← Edit
          </button>
        </div>
      </div>

      <div className="space-y-3 bg-white px-4 py-4 md:px-6 md:py-5">
        <div className="rounded-xl border border-accent/20 bg-accent-soft/60 px-3.5 py-3">
          <p className="text-[10px] font-semibold tracking-wide text-accent uppercase">
            We will contact you here
          </p>
          <p className="font-display mt-1 text-lg font-bold text-ink">{formatTg(tg)}</p>
          <p className="mt-1.5 text-[12px] leading-snug text-ink-soft">
            After payment is confirmed, login ID, password, and access link are sent only to this
            Telegram account. Double-check it before you pay.
          </p>
        </div>

        <div className="rounded-xl border border-line bg-bg/80 px-3.5 py-3 text-[13px]">
          Plan slots ·{" "}
          <span className="text-ink-soft">
            {draft.channelCount} channel(s) — connect private channels after access is approved
          </span>
        </div>

        {order?.returningCustomer ? (
          <div className="rounded-xl border border-accent/20 bg-accent-soft/50 px-3.5 py-3 text-[13px] text-ink-soft">
            We already know this Telegram account. After approval you’ll keep the{" "}
            <strong className="text-ink">same login</strong> — manage your plan from there.
          </div>
        ) : null}

        {!payAddress ? (
          <div className="rounded-xl border border-danger/30 bg-danger-soft px-3 py-3 text-[13px] text-danger">
            Payment address missing. Set PAYMENT_TRC20_ADDRESS / NEXT_PUBLIC_PAYMENT_TRC20_ADDRESS.
          </div>
        ) : (
          <div className="rounded-xl border border-line bg-bg px-3 py-4">
            <p className="text-center text-[11px] font-semibold tracking-wide text-ink-faint uppercase">
              Send only USDT on TRC20 (Tron)
            </p>
            <div className="mx-auto mt-3 w-fit rounded-2xl border border-line bg-white p-3 shadow-sm">
              {qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qrDataUrl} alt="USDT TRC-20 address QR" className="h-[200px] w-[200px]" />
              ) : (
                <div className="flex h-[200px] w-[200px] items-center justify-center text-[12px] text-ink-faint">
                  …
                </div>
              )}
            </div>
            <p className="mt-2 text-center text-[11px] text-ink-faint">
              QR encodes USDT (TRC20) + exact amount. Still verify amount before sending.
            </p>

            <div className="mt-3 rounded-xl border border-line bg-white px-3 py-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold tracking-wide text-ink-faint uppercase">
                    Exact amount
                  </p>
                  <p className="font-display text-xl font-bold text-ink">
                    {payAmount} <span className="text-sm font-semibold text-ink-soft">USDT</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copy(payAmount, "amount")}
                  className="rounded-full border border-line px-3 py-1.5 text-[12px] font-semibold"
                >
                  {copied === "amount" ? "Copied" : "Copy"}
                </button>
              </div>
            </div>

            <div className="mt-2 rounded-xl border border-line bg-white px-3 py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold tracking-wide text-ink-faint uppercase">
                    Address (paste into Send)
                  </p>
                  <p className="mt-0.5 break-all font-mono text-[12px] text-ink">{payAddress}</p>
                  <p className="mt-1 text-[10px] text-ink-faint">
                    Copy puts the wallet only — no network / token / amount params.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copy(bareTronAddress(payAddress), "address")}
                  className="shrink-0 rounded-full border border-line px-3 py-1.5 text-[12px] font-semibold"
                >
                  {copied === "address" ? "Copied" : "Copy address"}
                </button>
              </div>
            </div>
          </div>
        )}

        {syncError ? (
          <div className="space-y-2">
            <p className="text-[12px] text-danger">
              {syncError} (QR still works — order must save before “I’ve paid”.)
            </p>
            <button
              type="button"
              onClick={() => setRetryKey((k) => k + 1)}
              className="rounded-full border border-line px-3 py-1.5 text-[12px] font-semibold"
            >
              Retry save order
            </button>
          </div>
        ) : order ? (
          <p className="text-[11px] text-ink-faint">Order saved · {order.id}</p>
        ) : (
          <p className="text-[11px] text-ink-faint">
            {savingOrder ? "Saving order…" : "Waiting for order…"}
          </p>
        )}

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line px-3 py-2.5">
          <input
            type="checkbox"
            checked={confirmedId}
            onChange={(e) => onConfirmId(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-line accent-[var(--accent)]"
          />
          <span className="text-[12px] leading-snug text-ink-soft">
            I confirm Telegram <strong className="text-ink">{formatTg(tg)}</strong> and will send{" "}
            <strong className="text-ink">{payAmount} USDT</strong> on TRC20.
          </span>
        </label>

        <button
          type="button"
          disabled={!confirmedId || !order || marking || marked || savingOrder}
          onClick={markPaid}
          className="w-full rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white transition enabled:hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {savingOrder
            ? "Saving order…"
            : marking
              ? "Saving…"
              : marked
                ? "Submitted — awaiting review"
                : !order
                  ? "Waiting for order save…"
                  : "I’ve paid this exact amount"}
        </button>
        {markMsg ? (
          <p className="text-center text-[12px] text-danger">{markMsg}</p>
        ) : (
          <p className="text-center text-[11px] text-ink-faint">
            “I’ve paid” does not unlock access. USDT must be confirmed on-chain / by admin.
          </p>
        )}
      </div>
    </div>
  );
}
