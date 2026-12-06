/**
 * In-memory session for Telegram users.
 * Reads hit RAM after first load; writes update RAM immediately and persist to Supabase
 * in the background so button clicks don't wait on the network.
 */
import * as db from "./db.js";
import {
  applyExpiryInPlace,
  daysRemaining,
  formatPeriod,
  formatShortDate,
  isPlanLive,
  remainingLabel,
  resolveExpiresAt,
  resolveStartedAt,
} from "./plan.js";

type UserRow = Record<string, any>;

const users = new Map<number, UserRow>();
const loading = new Map<number, Promise<UserRow | null>>();

function channelsOf(user: UserRow | null | undefined) {
  if (!user) return [] as any[];
  if (Array.isArray(user.channels)) {
    return user.channels.filter((c: any) => c && typeof c === "object");
  }
  if (user.channel_username) {
    return [
      {
        username: user.channel_username,
        chat_id: user.channel_chat_id,
        title: user.channel_title,
        status: user.channel_status || "pending",
        verified_at: user.channel_verified_at,
        paused: false,
      },
    ];
  }
  return [];
}

export function bundleFrom(user: UserRow | null) {
  if (user) applyExpiryInPlace(user);
  const telegramId = user ? Number(user.telegram_id) : 0;
  const channels = channelsOf(user).map((ch) => ({ ...ch, telegram_id: telegramId }));
  // newest first (same as db.listChannels)
  channels.reverse();
  const startedAt = resolveStartedAt(user);
  const expiresAt = resolveExpiresAt(user);
  const live = isPlanLive(user);
  const sub = live
    ? {
        telegram_id: telegramId,
        plan_code: user!.selected_plan,
        status: "active" as const,
        paid_at: user!.paid_at,
        started_at: startedAt,
        expires_at: expiresAt,
      }
    : null;
  const plan = db.PLANS[user?.selected_plan || ""] || null;
  const slotUsed = channels.filter((c) =>
    ["verified", "detected", "pending"].includes(String(c.status || ""))
  ).length;
  const fromUser = Number((user as any)?.channel_slots) || 0;
  const slotMax = fromUser > 0 ? fromUser : Number(plan?.max_channels) || 0;
  return {
    user: user || ({} as UserRow),
    channels,
    verified: channels.filter((c) => c.status === "verified" && !c.paused),
    pending: channels.filter((c) => c.status === "pending"),
    paused: channels.filter((c) => c.paused || c.status === "paused"),
    sub,
    flow: user?.flow_state || "idle",
    selectedPlan: user?.selected_plan || null,
    planStartedAt: startedAt,
    planExpiresAt: expiresAt,
    daysLeft: daysRemaining(expiresAt),
    channelSlots: { used: slotUsed, max: slotMax },
  };
}

export function peek(telegramId: number): UserRow | null {
  return users.get(telegramId) || null;
}

export function put(user: UserRow) {
  if (!user?.telegram_id) return;
  users.set(Number(user.telegram_id), user);
}

export function invalidate(telegramId: number) {
  users.delete(telegramId);
}

/** Load once from Supabase; later calls are free from memory. */
export async function ensure(
  telegramId: number,
  hint?: { username?: string | null; firstName?: string | null }
): Promise<UserRow | null> {
  const cached = users.get(telegramId);
  if (cached) {
    // In-memory day math only — no Supabase write on every chat
    applyExpiryInPlace(cached);
    touchProfile(telegramId, hint?.username, hint?.firstName);
    return cached;
  }

  let pending = loading.get(telegramId);
  if (!pending) {
    pending = (async () => {
      let user = await db.getUser(telegramId);
      if (!user) {
        await db.upsertUser(telegramId, hint?.username, hint?.firstName);
        user = await db.getUser(telegramId);
      }
      if (user) users.set(telegramId, user);
      return user;
    })().finally(() => loading.delete(telegramId));
    loading.set(telegramId, pending);
  }

  const user = await pending;
  if (user) touchProfile(telegramId, hint?.username, hint?.firstName);
  return users.get(telegramId) || user;
}

export function getBundle(telegramId: number) {
  return bundleFrom(users.get(telegramId) || null);
}

export async function getBundleEnsured(
  telegramId: number,
  hint?: { username?: string | null; firstName?: string | null }
) {
  await ensure(telegramId, hint);
  return getBundle(telegramId);
}

function touchProfile(
  telegramId: number,
  username?: string | null,
  firstName?: string | null
) {
  const user = users.get(telegramId);
  if (!user) return;
  const nextUser = username !== undefined ? username : user.username;
  const nextName = firstName !== undefined ? firstName : user.first_name;
  if (user.username === nextUser && user.first_name === nextName) return;
  user.username = nextUser;
  user.first_name = nextName;
  user.updated_at = new Date().toISOString();
  // Persist quietly — never block UX
  void db.upsertUser(telegramId, nextUser, nextName).catch(() => undefined);
}

export function setFlow(telegramId: number, flowState: string, selectedPlan?: string | null) {
  const user = users.get(telegramId);
  if (user) {
    user.flow_state = flowState;
    if (selectedPlan !== undefined) user.selected_plan = selectedPlan;
    user.updated_at = new Date().toISOString();
  }
  void db.setFlow(telegramId, flowState, selectedPlan).catch(() => undefined);
}

export function createSubscription(telegramId: number, planCode: string) {
  const plan = db.PLANS[planCode];
  const user = users.get(telegramId);
  const renewing = isPlanLive(user || null);
  if (user) {
    user.selected_plan = planCode;
    user.plan_status = renewing ? "active" : "pending_payment";
    user.payment_amount = plan.price_amount;
    user.payment_method = "manual";
    user.payment_status = "pending";
    if (!renewing) {
      user.paid_at = null;
      user.plan_started_at = null;
      user.plan_expires_at = null;
    }
    user.updated_at = new Date().toISOString();
  }
  void db.createSubscription(telegramId, planCode).catch(() => undefined);
}

export async function addChannel(telegramId: number, username: string) {
  username = username.replace(/^@/, "").toLowerCase();
  const user = users.get(telegramId) || (await ensure(telegramId));
  if (!user) return null;

  const channels = channelsOf(user);
  let found = false;
  for (const ch of channels) {
    if (String(ch.username || "").toLowerCase() === username) {
      ch.status = "pending";
      ch.chat_id = null;
      ch.title = null;
      ch.verified_at = null;
      ch.paused = false;
      found = true;
      break;
    }
  }
  if (!found) {
    channels.push({
      username,
      chat_id: null,
      title: null,
      status: "pending",
      verified_at: null,
      paused: false,
    });
  }
  user.channels = channels;
  user.channel_username = username;
  user.channel_status = "pending";
  user.channel_chat_id = null;
  user.channel_title = null;
  user.channel_verified_at = null;
  user.updated_at = new Date().toISOString();
  users.set(telegramId, user);

  // Durable write — await so channel isn't lost if process dies mid-flow
  await db.addChannel(telegramId, username);
  await reloadKeepingLocal(telegramId);
  return username;
}

/** Prefer in-memory write-behind fields over a slower DB round-trip. */
async function reloadKeepingLocal(telegramId: number) {
  const mem = users.get(telegramId);
  const fresh = await db.getUser(telegramId);
  if (!fresh) return null;
  if (mem) {
    fresh.flow_state = mem.flow_state;
    fresh.selected_plan = mem.selected_plan;
    fresh.plan_status = mem.plan_status;
    fresh.payment_status = mem.payment_status;
    fresh.payment_amount = mem.payment_amount;
    fresh.payment_method = mem.payment_method;
    fresh.paid_at = mem.paid_at;
    fresh.plan_started_at = mem.plan_started_at;
    fresh.plan_expires_at = mem.plan_expires_at;
  }
  users.set(telegramId, fresh);
  return fresh;
}

export async function markPaymentSubmitted(telegramId: number) {
  const user = users.get(telegramId);
  if (user) {
    if (!user.selected_plan) return null;
    const renewing = isPlanLive(user);
    user.plan_status = renewing ? "active" : "pending_payment";
    user.payment_status = "pending";
    user.payment_method = "usdt_trc20";
    user.flow_state = "await_review";
    user.updated_at = new Date().toISOString();
  }
  const row = await db.markPaymentSubmitted(telegramId);
  if (row) users.set(telegramId, row);
  return row || users.get(telegramId) || null;
}

export async function markChannelDetected(
  telegramId: number,
  chatId: number,
  opts?: { username?: string | null; title?: string | null }
) {
  const updated = await db.markChannelDetected(telegramId, chatId, opts);
  await reloadKeepingLocal(telegramId);
  return updated;
}

export async function confirmChannelDetected(telegramId: number, chatId: number) {
  const updated = await db.confirmChannelDetected(telegramId, chatId);
  await reloadKeepingLocal(telegramId);
  const user = users.get(telegramId);
  if (user) {
    user.flow_state = "idle";
    user.updated_at = new Date().toISOString();
  }
  void db.setFlow(telegramId, "idle").catch(() => undefined);
  return updated;
}

export async function markChannelVerified(
  telegramId: number,
  username: string,
  chatId: number,
  title?: string | null
) {
  const updated = await db.markChannelVerified(telegramId, username, chatId, title);
  await reloadKeepingLocal(telegramId);
  const user = users.get(telegramId);
  if (user) {
    user.flow_state = "idle";
    user.updated_at = new Date().toISOString();
  }
  void db.setFlow(telegramId, "idle").catch(() => undefined);
  return updated;
}

export function profileSummary(telegramId: number): string {
  const user = users.get(telegramId);
  if (!user) return "No profile yet. Send /start";
  applyExpiryInPlace(user);
  const channels = channelsOf(user);
  const plan = db.PLANS[user.selected_plan || ""] || {};
  const started = resolveStartedAt(user);
  const expires = resolveExpiresAt(user);
  const lines = [
    "Your profile",
    `Name: ${user.first_name || "—"}`,
    user.username ? `Telegram: @${user.username}` : "Telegram: —",
    `Plan: ${(plan as any).name || user.selected_plan || "—"} (${user.plan_status || "none"})`,
    `Period: ${formatPeriod(started, expires)}`,
    `Time left: ${remainingLabel(expires)}`,
    `Payment: ${user.payment_status || "none"}${user.payment_amount != null ? ` · ₹${user.payment_amount}` : ""}`,
  ];
  if (user.paid_at) lines.push(`Last paid: ${formatShortDate(user.paid_at)}`);
  const max = (plan as any).max_channels || 0;
  const used = channels.filter((c) => c.status === "verified" || c.status === "pending").length;
  lines.push(`Channels: ${used}/${max || "—"}`);
  if (!channels.length) lines.push("• none yet");
  else {
    for (const ch of [...channels].reverse()) {
      let bit = `• @${ch.username} · ${ch.status}`;
      if (ch.title) bit += ` · ${ch.title}`;
      lines.push(bit);
    }
  }
  return lines.join("\n");
}

/** After admin approves payment from console, refresh that user in RAM. */
export async function refresh(telegramId: number) {
  const user = await db.getUser(telegramId);
  if (user) users.set(telegramId, user);
  else users.delete(telegramId);
  return user;
}
