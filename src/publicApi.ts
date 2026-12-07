/**
 * Public website / portal flows — Hostinger is the only process that touches Supabase.
 */
import { randomBytes, randomInt } from "node:crypto";
import * as db from "./db.js";
import { portalBaseUrl } from "./config.js";
import { parseTelegramIdentity } from "./telegramIdentity.js";
import { clientIpFromExpress, rateLimit } from "./rateLimit.js";
import { getBotUsername } from "./runtime.js";

const HOUR = 60 * 60 * 1000;
const USDT_TRC20_CONTRACT = "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t";

/** Bare T-address for copy/paste — strip tron: URI + ?query. */
function bareTronAddress(raw: string): string {
  let s = String(raw || "").trim();
  if (!s) return "";
  const q = s.indexOf("?");
  if (q >= 0) s = s.slice(0, q);
  s = s.replace(/^tron:/i, "").trim();
  const m = s.match(/T[1-9A-HJ-NP-Za-km-z]{33}/);
  return m ? m[0] : s;
}

type PlanCode = "1ch" | "3ch" | "5ch" | "10ch" | "custom";

const FIXED_PLANS: Record<Exclude<PlanCode, "custom">, { amount: number; channels: number }> = {
  "1ch": { amount: 249, channels: 1 },
  "3ch": { amount: 699, channels: 3 },
  "5ch": { amount: 999, channels: 5 },
  "10ch": { amount: 1799, channels: 10 },
};

function relaxCheckoutLimits(): boolean {
  return process.env.NODE_ENV !== "production";
}

function priceForChannels(n: number): number {
  const count = Math.max(0, Math.floor(n));
  if (count <= 0) return 0;
  if (count === 1) return 249;
  if (count <= 3) return 699;
  if (count <= 5) return 999;
  if (count <= 10) return 1799;
  return 180 * count;
}

function resolveBase(plan: PlanCode, channelCount: number, clientAmount: number): number {
  if (plan === "custom") return priceForChannels(channelCount);
  const p = FIXED_PLANS[plan];
  if (p) return p.amount;
  return Math.round(clientAmount);
}

function publicId(): string {
  return `ord_${randomBytes(8).toString("hex")}`;
}

function makeUniqueUsdtAmount(baseDollars: number): string {
  const base = Math.round(baseDollars);
  if (base <= 0) throw new Error("Invalid base amount");
  const frac = randomInt(1, 10000);
  return (base + frac / 10000).toFixed(4);
}

function tronUsdtQrPayload(address: string, amountUsdt: string): string {
  const addr = bareTronAddress(address);
  return `tron:${addr}?network=tron&token=${USDT_TRC20_CONTRACT}&amount=${String(amountUsdt).trim()}`;
}

function validPreferred(raw: string | undefined, base: number): string | null {
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  if (Math.floor(n) !== base) return null;
  if (n <= base || n >= base + 1) return null;
  return n.toFixed(4);
}

function botStartUrl(orderId: string): string {
  const bot = getBotUsername().replace(/^@/, "");
  const payload = orderId.replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 64);
  return `https://t.me/${bot}?start=${payload}`;
}

function daysRemaining(expiresAt?: string | null, now = Date.now()): number | null {
  if (!expiresAt) return null;
  const end = new Date(expiresAt);
  const cur = new Date(now);
  const endDay = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  const curDay = Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth(), cur.getUTCDate());
  return Math.max(0, Math.round((endDay - curDay) / 86_400_000));
}

function isPlanLive(
  user: { plan_status?: string | null; plan_expires_at?: string | null } | null,
  now = Date.now()
): boolean {
  if (!user || user.plan_status !== "active") return false;
  if (!user.plan_expires_at) return true;
  return new Date(user.plan_expires_at).getTime() > now;
}

export type HttpResult = {
  status: number;
  body: Record<string, unknown>;
  headers?: Record<string, string>;
};

export async function checkoutCreate(
  body: Record<string, unknown>,
  reqMeta: { headers: Record<string, unknown>; ip?: string }
): Promise<HttpResult> {
  const ip = clientIpFromExpress(reqMeta);
  if (!relaxCheckoutLimits()) {
    const ipGate = rateLimit(`checkout:ip:${ip}`, { limit: 8, windowMs: HOUR });
    if (!ipGate.ok) {
      return {
        status: 429,
        headers: { "Retry-After": String(ipGate.retryAfterSec) },
        body: {
          ok: false,
          error: `Too many checkout attempts. Try again in ~${ipGate.retryAfterSec}s.`,
        },
      };
    }
  }

  const name = String(body.name || "").trim();
  const parsedTg = parseTelegramIdentity(String(body.telegramId || ""));
  const telegramId = parsedTg?.stored || "";
  const plan = String(body.plan || "").trim() as PlanCode;
  const fixedCount = plan === "custom" ? 0 : Number(FIXED_PLANS[plan as Exclude<PlanCode, "custom">]?.channels || 0);
  const channelCount = plan === "custom" ? Number(body.channelCount) || 0 : fixedCount;
  const channels: string[] = [];

  if (!name || name.length < 2) {
    return { status: 400, body: { ok: false, error: "Invalid name" } };
  }
  if (!parsedTg || !telegramId) {
    return { status: 400, body: { ok: false, error: "Invalid Telegram @username or link" } };
  }
  if (!["1ch", "3ch", "5ch", "10ch", "custom"].includes(plan)) {
    return { status: 400, body: { ok: false, error: "Invalid plan" } };
  }
  if (!Number.isFinite(channelCount) || channelCount < 1) {
    return { status: 400, body: { ok: false, error: "Invalid channel count" } };
  }

  if (!relaxCheckoutLimits()) {
    const tgGate = rateLimit(`checkout:tg:${telegramId.toLowerCase()}`, {
      limit: 4,
      windowMs: HOUR,
    });
    if (!tgGate.ok) {
      return {
        status: 429,
        headers: { "Retry-After": String(tgGate.retryAfterSec) },
        body: {
          ok: false,
          error: `Too many orders for this Telegram ID. Try again in ~${tgGate.retryAfterSec}s.`,
        },
      };
    }
  }

  const base = resolveBase(plan, channelCount, Number(body.amount) || 0);
  if (base <= 0) {
    return { status: 400, body: { ok: false, error: "Invalid amount" } };
  }

  if (!relaxCheckoutLimits()) {
    const openCount = await db.countOpenWebOrders(telegramId, new Date(Date.now() - HOUR).toISOString());
    if (openCount >= 3) {
      return {
        status: 429,
        body: {
          ok: false,
          error:
            "You already have open unpaid orders. Finish or wait for review before creating more.",
        },
      };
    }
  }

  // Always read fresh wallet so address changes apply without restart
  const pay = await db.getPaymentSettings(true);
  const address = bareTronAddress(String(pay.trc20_address || ""));
  const network = String(pay.network_label || "USDT · TRC20").trim();

  if (!address || !address.startsWith("T") || address.length < 30) {
    return { status: 503, body: { ok: false, error: "Payment wallet not configured yet" } };
  }

  const demoWallet = /replaceme|demo|xyzind/i.test(address);
  const planLabel =
    String(body.planLabel || "").trim() ||
    (plan === "custom" ? `Custom · ${channelCount} channels` : plan);

  const preferred = validPreferred(
    body.preferredAmountUsdt != null ? String(body.preferredAmountUsdt) : undefined,
    base
  );
  let expected = "";
  let row: Record<string, unknown> | null = null;
  let lastError = "";

  for (let attempt = 0; attempt < 12; attempt++) {
    expected = attempt === 0 && preferred ? preferred : makeUniqueUsdtAmount(base);
    try {
      row = await db.insertWebOrder({
        public_id: publicId(),
        full_name: name,
        telegram_id: telegramId,
        plan_code: plan,
        plan_label: planLabel,
        channel_count: channelCount,
        channels,
        base_amount_usdt: base,
        expected_amount_usdt: expected,
        network_label: network,
        pay_address: address,
        status: "awaiting_payment",
      });
      break;
    } catch (err: any) {
      lastError = err?.message || "insert failed";
      if (!/unique|duplicate/i.test(lastError)) {
        return {
          status: 500,
          body: {
            ok: false,
            error: lastError.includes("web_orders")
              ? "Run supabase/web_orders.sql in Supabase, then retry."
              : lastError,
          },
        };
      }
    }
  }

  if (!row) {
    return {
      status: 500,
      body: { ok: false, error: lastError || "Could not allocate unique amount" },
    };
  }

  const returningCustomer = await db.hasPortalLoginForIdentity(telegramId);

  return {
    status: 200,
    body: {
      ok: true,
      returningCustomer,
      order: {
        id: row.public_id,
        amountUsdt: expected,
        baseAmountUsdt: base,
        address,
        network,
        qrPayload: tronUsdtQrPayload(address, expected),
        planLabel,
        telegramId,
        name,
        channels,
        status: row.status,
        demoWallet,
      },
    },
  };
}

export async function checkoutMarkPaid(body: Record<string, unknown>): Promise<HttpResult> {
  const orderId = String(body.orderId || "").trim();
  if (!orderId) {
    return { status: 400, body: { ok: false, error: "Missing order" } };
  }
  if (!body.confirmedTelegram) {
    return { status: 400, body: { ok: false, error: "Confirm your Telegram username first" } };
  }

  const existing = await db.getWebOrder(orderId);
  if (!existing) {
    return { status: 404, body: { ok: false, error: "Order not found" } };
  }

  const connect = {
    botUsername: getBotUsername(),
    botStartUrl: botStartUrl(orderId),
    portalUrl: portalBaseUrl(),
  };

  if (existing.status === "paid") {
    return {
      status: 200,
      body: {
        ok: true,
        status: "paid",
        message: "Already confirmed. Connect the bot if you haven’t, then check Telegram for login.",
        ...connect,
      },
    };
  }

  if (existing.status === "submitted") {
    return {
      status: 200,
      body: {
        ok: true,
        status: "submitted",
        message: "Already marked. Connect the bot so we can DM your portal login after approval.",
        ...connect,
      },
    };
  }

  if (existing.status !== "awaiting_payment") {
    return { status: 409, body: { ok: false, error: "Order is closed" } };
  }

  const full = await db.markWebOrderSubmitted(orderId);
  const order = full || existing;

  try {
    await db.syncUserFromWebOrder(order as any);
  } catch (syncErr) {
    console.warn("users sync after mark-paid failed", syncErr);
  }

  return {
    status: 200,
    body: {
      ok: true,
      status: "submitted",
      message:
        "Marked as paid. Open the bot and tap Start so we can send your portal login after approval.",
      telegramId: existing.telegram_id,
      amountUsdt: existing.expected_amount_usdt,
      ...connect,
    },
  };
}

export async function portalLogin(body: Record<string, unknown>): Promise<HttpResult> {
  const username = String(body.username || "").trim().toLowerCase();
  const password = String(body.password || "");
  if (!username || !password) {
    return { status: 400, body: { ok: false, error: "Username and password required" } };
  }
  try {
    const account = await db.authenticateCustomer(username, password);
    if (!account) {
      return { status: 401, body: { ok: false, error: "Invalid login" } };
    }
    return {
      status: 200,
      body: { ok: true, username: account.username, telegramId: account.telegram_id },
    };
  } catch (err: any) {
    const msg = String(err?.message || err);
    return {
      status: 500,
      body: {
        ok: false,
        error: msg.includes("customer_accounts")
          ? "Run supabase/ESSENTIAL.sql in Supabase SQL Editor, then retry."
          : msg,
      },
    };
  }
}

export async function portalProfile(telegramId: number, sessionUsername?: string): Promise<HttpResult> {
  if (!Number.isFinite(telegramId) || telegramId <= 0) {
    return { status: 400, body: { ok: false, error: "Invalid telegram_id" } };
  }
  const user = await db.getUser(telegramId);
  if (!user) {
    return { status: 404, body: { ok: false, error: "Profile not found" } };
  }
  const channels = Array.isArray(user.channels) ? user.channels : [];
  const accountUsername =
    sessionUsername ||
    (await db.getCustomerAccount(telegramId))?.username ||
    null;
  return {
    status: 200,
    body: {
      ok: true,
      account: {
        username: accountUsername,
        telegram_id: telegramId,
        telegram_username: user.username || null,
        first_name: user.first_name,
        selected_plan: user.selected_plan,
        plan_status: user.plan_status,
        payment_status: user.payment_status,
        plan_started_at: user.plan_started_at,
        plan_expires_at: user.plan_expires_at,
        days_remaining: daysRemaining(user.plan_expires_at),
        active: isPlanLive(user),
        channel_slots: user.channel_slots ?? null,
        channels,
        channel_username: user.channel_username,
        channel_status: user.channel_status,
        paid_at: user.paid_at,
      },
    },
  };
}
