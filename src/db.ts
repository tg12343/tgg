import crypto from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  env,
  paymentNetworkLabel as envPaymentNetwork,
  paymentTrc20Address as envPaymentAddress,
} from "./config.js";
import {
  applyExpiryInPlace,
  daysRemaining,
  isPlanLive,
  nextPeriodBounds,
  PLAN_SYNC_MS,
  resolveExpiresAt,
  resolveStartedAt,
} from "./plan.js";

export type PaymentSettings = {
  id: number;
  network_label: string;
  trc20_address: string;
  updated_at?: string | null;
};

let paymentCache: { at: number; value: PaymentSettings } | null = null;
/** Wallet rarely changes — daily cache (same cadence as plan sync). */
const PAYMENT_CACHE_MS = PLAN_SYNC_MS;

function toPaymentSettings(row: {
  id?: number;
  network_label?: string | null;
  trc20_address: string;
  updated_at?: string | null;
}): PaymentSettings {
  return {
    id: Number(row.id || 1),
    network_label: String(row.network_label || "USDT · TRC20").trim() || "USDT · TRC20",
    trc20_address: String(row.trc20_address || "").trim(),
    updated_at: row.updated_at || null,
  };
}

function envPaymentFallback(): PaymentSettings {
  return toPaymentSettings({
    id: 1,
    network_label: envPaymentNetwork(),
    trc20_address: envPaymentAddress(),
  });
}

/**
 * Wallet from Supabase `payment_settings` (edit there only).
 * QR is generated dynamically from the address — change wallet in SQL → new QR next payment.
 */
export async function getPaymentSettings(force = false): Promise<PaymentSettings> {
  if (!force && paymentCache && Date.now() - paymentCache.at < PAYMENT_CACHE_MS) {
    return paymentCache.value;
  }
  try {
    const { data, error } = await getClient()
      .from("payment_settings")
      .select("id,network_label,trc20_address,updated_at")
      .eq("id", 1)
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (data?.trc20_address) {
      const value = toPaymentSettings(data);
      paymentCache = { at: Date.now(), value };
      return value;
    }
  } catch (err) {
    console.warn("payment_settings read failed — using env fallback", (err as any)?.message || err);
  }
  const value = envPaymentFallback();
  paymentCache = { at: Date.now(), value };
  return value;
}

export function clearPaymentSettingsCache() {
  paymentCache = null;
}

/** Master knobs — Admin Settings. Short TTL so edits show up quickly. */
export type AppSettings = {
  id: number;
  tip_teaser: string;
  tip_button_prefix: string;
  tip_button_fallback: string;
  tip_ttl_hours: number;
  tip_auto_label: boolean;
  feature_ephemeral: boolean;
  feature_ai_rewrite: boolean;
  updated_at?: string | null;
};

const DEFAULT_APP_SETTINGS: AppSettings = {
  id: 1,
  tip_teaser: "🔐",
  tip_button_prefix: "🔥",
  tip_button_fallback: "Open",
  tip_ttl_hours: 24,
  tip_auto_label: true,
  feature_ephemeral: true,
  feature_ai_rewrite: false,
  updated_at: null,
};

let appSettingsCache: { at: number; value: AppSettings } | null = null;
const APP_SETTINGS_CACHE_MS = 30_000;

function toAppSettings(row: Partial<AppSettings> | null | undefined): AppSettings {
  const ttl = Number(row?.tip_ttl_hours);
  return {
    id: 1,
    tip_teaser: String(row?.tip_teaser ?? DEFAULT_APP_SETTINGS.tip_teaser).trim() || "🔐",
    tip_button_prefix:
      String(row?.tip_button_prefix ?? DEFAULT_APP_SETTINGS.tip_button_prefix).trim() || "🔥",
    tip_button_fallback:
      String(row?.tip_button_fallback ?? DEFAULT_APP_SETTINGS.tip_button_fallback).trim() || "Open",
    tip_ttl_hours: Number.isFinite(ttl) && ttl > 0 ? Math.min(168, Math.floor(ttl)) : 24,
    tip_auto_label: row?.tip_auto_label !== false,
    feature_ephemeral: row?.feature_ephemeral !== false,
    feature_ai_rewrite: Boolean(row?.feature_ai_rewrite),
    updated_at: row?.updated_at || null,
  };
}

export async function getAppSettings(force = false): Promise<AppSettings> {
  if (!force && appSettingsCache && Date.now() - appSettingsCache.at < APP_SETTINGS_CACHE_MS) {
    return appSettingsCache.value;
  }
  try {
    const { data, error } = await getClient()
      .from("app_settings")
      .select(
        "id,tip_teaser,tip_button_prefix,tip_button_fallback,tip_ttl_hours,tip_auto_label,feature_ephemeral,feature_ai_rewrite,updated_at"
      )
      .eq("id", 1)
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    const value = toAppSettings(data || undefined);
    appSettingsCache = { at: Date.now(), value };
    return value;
  } catch (err) {
    console.warn("app_settings read failed — using defaults", (err as any)?.message || err);
    const value = { ...DEFAULT_APP_SETTINGS };
    appSettingsCache = { at: Date.now(), value };
    return value;
  }
}

export async function upsertAppSettings(
  patch: Partial<Omit<AppSettings, "id" | "updated_at">>
): Promise<AppSettings> {
  const current = await getAppSettings(true);
  const next = toAppSettings({
    ...current,
    ...patch,
    tip_teaser: patch.tip_teaser ?? current.tip_teaser,
    tip_button_prefix: patch.tip_button_prefix ?? current.tip_button_prefix,
    tip_button_fallback: patch.tip_button_fallback ?? current.tip_button_fallback,
    tip_ttl_hours: patch.tip_ttl_hours ?? current.tip_ttl_hours,
    tip_auto_label: patch.tip_auto_label ?? current.tip_auto_label,
    feature_ephemeral: patch.feature_ephemeral ?? current.feature_ephemeral,
    feature_ai_rewrite: patch.feature_ai_rewrite ?? current.feature_ai_rewrite,
  });
  const { error } = await getClient()
    .from("app_settings")
    .upsert(
      {
        id: 1,
        tip_teaser: next.tip_teaser,
        tip_button_prefix: next.tip_button_prefix,
        tip_button_fallback: next.tip_button_fallback,
        tip_ttl_hours: next.tip_ttl_hours,
        tip_auto_label: next.tip_auto_label,
        feature_ephemeral: next.feature_ephemeral,
        feature_ai_rewrite: next.feature_ai_rewrite,
        updated_at: nowIso(),
      },
      { onConflict: "id" }
    );
  if (error) throw error;
  clearAppSettingsCache();
  return getAppSettings(true);
}

export function clearAppSettingsCache() {
  appSettingsCache = null;
}

/** Optional per-channel tip overrides (channel_profiles). */
export type ChannelTipProfile = {
  chat_id: number;
  tip_button_label: string;
  tip_teaser: string;
};

const channelTipProfileCache = new Map<number, { at: number; value: ChannelTipProfile | null }>();
const CHANNEL_TIP_PROFILE_CACHE_MS = 60_000;

export async function getChannelTipProfile(chatId: number): Promise<ChannelTipProfile | null> {
  const cached = channelTipProfileCache.get(chatId);
  if (cached && Date.now() - cached.at < CHANNEL_TIP_PROFILE_CACHE_MS) return cached.value;
  try {
    const { data, error } = await getClient()
      .from("channel_profiles")
      .select("chat_id,tip_button_label,tip_teaser")
      .eq("chat_id", chatId)
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      channelTipProfileCache.set(chatId, { at: Date.now(), value: null });
      return null;
    }
    const value: ChannelTipProfile = {
      chat_id: Number(data.chat_id),
      tip_button_label: String((data as any).tip_button_label || "").trim(),
      tip_teaser: String((data as any).tip_teaser || "").trim(),
    };
    channelTipProfileCache.set(chatId, { at: Date.now(), value });
    return value;
  } catch {
    channelTipProfileCache.set(chatId, { at: Date.now(), value: null });
    return null;
  }
}

export function clearChannelTipProfileCache(chatId?: number) {
  if (chatId != null) channelTipProfileCache.delete(chatId);
  else channelTipProfileCache.clear();
}

export type ChannelProfile = {
  chat_id: number;
  owner_telegram_id?: number | null;
  username?: string | null;
  title?: string | null;
  slang_notes?: string;
  persona?: string;
  structure_hints?: string;
  tagline?: string;
  language_pref?: string;
  tip_button_label?: string;
  tip_teaser?: string;
};

export async function getChannelProfile(chatId: number): Promise<ChannelProfile | null> {
  try {
    const { data, error } = await getClient()
      .from("channel_profiles")
      .select(
        "chat_id,owner_telegram_id,username,title,slang_notes,persona,structure_hints,tagline,language_pref,tip_button_label,tip_teaser"
      )
      .eq("chat_id", chatId)
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return (data as ChannelProfile) || null;
  } catch {
    return null;
  }
}

/** Map channel_profiles row → AI rewrite opts (no-op when AI off). */
export function profileToRewriteOpts(profile: ChannelProfile | null | undefined): {
  persona?: string;
  tagline?: string;
  rules?: string;
} {
  if (!profile) return {};
  const rules = [profile.slang_notes, profile.structure_hints, profile.language_pref]
    .map((s) => String(s || "").trim())
    .filter(Boolean)
    .join("\n");
  return {
    persona: profile.persona || undefined,
    tagline: profile.tagline || undefined,
    rules: rules || undefined,
  };
}

export const PLANS: Record<
  string,
  { code: string; name: string; max_channels: number; price_label: string; price_amount: number }
> = {
  "1ch": { code: "1ch", name: "1 Channel", max_channels: 1, price_label: "$249 / 30d", price_amount: 249 },
  "3ch": { code: "3ch", name: "3 Channels", max_channels: 3, price_label: "$699 / 30d", price_amount: 699 },
  "5ch": { code: "5ch", name: "5 Channels", max_channels: 5, price_label: "$999 / 30d", price_amount: 999 },
  "10ch": { code: "10ch", name: "10 Channels", max_channels: 10, price_label: "$1,799 / 30d", price_amount: 1799 },
  custom: { code: "custom", name: "Custom", max_channels: 99, price_label: "Flexible", price_amount: 0 },
};

let client: SupabaseClient | null = null;

function nowIso() {
  return new Date().toISOString();
}

export function getClient() {
  if (client) return client;
  const url = env("SUPABASE_URL");
  const key = env("SUPABASE_SECRET_KEY") || env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY");
  if (key.startsWith("sb_publishable_")) throw new Error("Need SECRET key, not publishable");
  client = createClient(url, key);
  return client;
}

export async function initDb() {
  await getClient().from("users").select("telegram_id").limit(1);
}

function channelsList(user: any): any[] {
  if (!user) return [];
  if (Array.isArray(user.channels)) return user.channels.filter((c: any) => c && typeof c === "object");
  if (user.channel_username) {
    return [
      {
        username: user.channel_username,
        chat_id: user.channel_chat_id,
        title: user.channel_title,
        status: user.channel_status || "pending",
        verified_at: user.channel_verified_at,
        telegram_id: user.telegram_id,
      },
    ];
  }
  return [];
}

function primaryFromList(channels: any[]) {
  if (!channels.length) {
    return {
      channel_username: null,
      channel_chat_id: null,
      channel_title: null,
      channel_status: null,
      channel_verified_at: null,
    };
  }
  const ordered = [...channels].sort((a, b) => {
    const av = a.status === "verified" ? 0 : 1;
    const bv = b.status === "verified" ? 0 : 1;
    return av - bv || String(a.username || "").localeCompare(String(b.username || ""));
  });
  const top = ordered[0];
  return {
    channel_username: top.username ?? null,
    channel_chat_id: top.chat_id ?? null,
    channel_title: top.title ?? null,
    channel_status: top.status ?? null,
    channel_verified_at: top.verified_at ?? null,
  };
}

async function saveChannels(telegramId: number, channels: any[]) {
  await getClient()
    .from("users")
    .update({ channels, updated_at: nowIso(), ...primaryFromList(channels) })
    .eq("telegram_id", telegramId);
  return getUser(telegramId);
}

export async function getUser(telegramId: number) {
  const { data } = await getClient().from("users").select("*").eq("telegram_id", telegramId).limit(1);
  const user = data?.[0] || null;
  // Days-left is local math only — never write expiry on every read
  if (user) applyExpiryInPlace(user);
  return user;
}

/** Match a prior /start (or sync) by public @username. */
export async function findUserByUsername(username: string) {
  const u = String(username || "")
    .replace(/^@+/, "")
    .trim()
    .toLowerCase();
  if (!u) return null;
  const { data } = await getClient()
    .from("users")
    .select("*")
    .ilike("username", u)
    .limit(1);
  const user = data?.[0] || null;
  if (user) applyExpiryInPlace(user);
  return user;
}

/** One Supabase round-trip for bot UX (subscription + channels). */
export async function getUserBundle(telegramId: number) {
  const user = await getUser(telegramId);
  const channels = channelsList(user).map((ch) => ({ ...ch, telegram_id: telegramId }));
  channels.reverse();
  const live = isPlanLive(user);
  const sub = live
    ? {
        telegram_id: telegramId,
        plan_code: user!.selected_plan,
        status: "active" as const,
        paid_at: user!.paid_at,
        started_at: resolveStartedAt(user),
        expires_at: resolveExpiresAt(user),
      }
    : null;
  return {
    user: user || null,
    channels,
    verified: channels.filter((c) => c.status === "verified"),
    pending: channels.filter((c) => c.status === "pending"),
    sub,
    flow: user?.flow_state || "idle",
    selectedPlan: user?.selected_plan || null,
  };
}

export async function upsertUser(telegramId: number, username?: string | null, firstName?: string | null) {
  const existing = await getUser(telegramId);
  if (existing) {
    await getClient()
      .from("users")
      .update({ username, first_name: firstName, updated_at: nowIso() })
      .eq("telegram_id", telegramId);
    return;
  }
  await getClient().from("users").insert({
    telegram_id: telegramId,
    username,
    first_name: firstName,
    flow_state: "idle",
    plan_status: "none",
    payment_status: "none",
    channels: [],
    created_at: nowIso(),
    updated_at: nowIso(),
  });
}

export async function setFlow(telegramId: number, flowState: string, selectedPlan?: string | null) {
  const payload: Record<string, unknown> = { flow_state: flowState, updated_at: nowIso() };
  if (selectedPlan !== undefined) payload.selected_plan = selectedPlan;
  await getClient().from("users").update(payload).eq("telegram_id", telegramId);
}

export async function markPlanExpired(telegramId: number) {
  await getClient()
    .from("users")
    .update({ plan_status: "expired", updated_at: nowIso() })
    .eq("telegram_id", telegramId);
}

/**
 * Rare batch write: mark due plans expired in Supabase.
 * Call at most once per day — UI already treats past plan_expires_at as dead in RAM.
 */
export async function sweepExpiredPlans(): Promise<number> {
  const { data } = await getClient()
    .from("users")
    .select("telegram_id,plan_status,plan_expires_at,paid_at,plan_started_at")
    .eq("plan_status", "active");
  const due: number[] = [];
  for (const row of data || []) {
    if (applyExpiryInPlace(row)) due.push(Number(row.telegram_id));
  }
  if (!due.length) return 0;
  // Chunked updates — one write per expired user (rare)
  await Promise.all(due.map((id) => markPlanExpired(id).catch(() => undefined)));
  return due.length;
}

export async function createSubscription(telegramId: number, planCode: string) {
  const plan = PLANS[planCode];
  const user = await getUser(telegramId);
  const renewing = isPlanLive(user);
  const payload: Record<string, unknown> = {
    selected_plan: planCode,
    plan_status: renewing ? "active" : "pending_payment",
    payment_amount: plan.price_amount,
    payment_method: "manual",
    payment_status: "pending",
    updated_at: nowIso(),
  };
  if (!renewing) {
    payload.paid_at = null;
    payload.plan_started_at = null;
    payload.plan_expires_at = null;
  }
  await getClient().from("users").update(payload).eq("telegram_id", telegramId);
  return telegramId;
}

/** User tapped “I’ve paid” — waiting for operator approval. */
export async function markPaymentSubmitted(telegramId: number) {
  const user = await getUser(telegramId);
  if (!user) return null;
  if (!user.selected_plan) return null;
  const renewing = isPlanLive(user);
  await getClient()
    .from("users")
    .update({
      // Keep live access during renew; first-time buyers stay pending
      plan_status: renewing ? "active" : "pending_payment",
      payment_status: "pending",
      payment_method: "usdt_trc20",
      flow_state: "await_review",
      updated_at: nowIso(),
    })
    .eq("telegram_id", telegramId);
  return getUser(telegramId);
}

/** Operator confirms USDT received → plan goes live / extends 30 days. */
export async function markSubscriptionPaid(telegramId: number) {
  const user = await getUser(telegramId);
  if (!user) return null;
  if (!user.selected_plan && user.plan_status === "none") return null;
  const bounds = nextPeriodBounds(user);
  const hasChannel = channelsList(user).some((c) => c.status === "verified" || c.status === "pending");
  await getClient()
    .from("users")
    .update({
      plan_status: "active",
      payment_status: "paid",
      paid_at: nowIso(),
      plan_started_at: bounds.startedAt,
      plan_expires_at: bounds.expiresAt,
      flow_state: hasChannel ? "idle" : "await_verify",
      updated_at: nowIso(),
    })
    .eq("telegram_id", telegramId);
  return getActiveSubscription(telegramId);
}

export async function listPendingPayments() {
  const { data } = await getClient()
    .from("users")
    .select(
      "telegram_id,username,first_name,selected_plan,plan_status,payment_status,payment_amount,channel_username,channel_title,updated_at,created_at"
    )
    .eq("payment_status", "pending")
    .order("updated_at", { ascending: false });
  return data || [];
}

/** Block / unblock a customer (portal + protection stay off while blocked). */
export async function setUserBlocked(telegramId: number, blocked: boolean) {
  const tid = Number(telegramId);
  const user = await getUser(tid);
  if (!user) throw Object.assign(new Error("User not found"), { status: 404 });
  const payload: Record<string, unknown> = {
    updated_at: nowIso(),
  };
  if (blocked) {
    payload.plan_status = "blocked";
    payload.flow_state = "blocked";
  } else {
    // Restore active if still within paid period, else expired/pending
    const expires = resolveExpiresAt(user);
    const live = Boolean(expires && new Date(expires).getTime() > Date.now() && user.paid_at);
    payload.plan_status = live ? "active" : user.paid_at ? "expired" : "pending_payment";
    payload.flow_state = "idle";
  }
  const { error } = await getClient().from("users").update(payload).eq("telegram_id", tid);
  if (error) throw error;
  return getUser(tid);
}

export async function setChannelPaused(chatId: number, paused: boolean) {
  const target = await getChannelByChatId(chatId);
  if (!target) return null;
  const tid = Number(target.telegram_id);
  const channels = channelsList(await getUser(tid));
  let updated: any = null;
  for (const ch of channels) {
    if (ch.chat_id != null && Number(ch.chat_id) === chatId) {
      ch.paused = paused;
      if (paused && ch.status === "verified") ch.status = "paused";
      if (!paused && ch.status === "paused") ch.status = "verified";
      updated = ch;
    }
  }
  if (!updated) return null;
  await saveChannels(tid, channels);
  updated.telegram_id = tid;
  return updated;
}

export async function getActiveSubscription(telegramId: number) {
  const user = await getUser(telegramId);
  if (!isPlanLive(user)) return null;
  return {
    telegram_id: telegramId,
    plan_code: user!.selected_plan,
    status: "active",
    paid_at: user!.paid_at,
    started_at: resolveStartedAt(user),
    expires_at: resolveExpiresAt(user),
  };
}

export async function addChannel(
  telegramId: number,
  username: string,
  opts?: { title?: string | null; privateSlot?: boolean }
) {
  username = username.replace(/^@/, "").toLowerCase();
  const user = (await getUser(telegramId)) || {};
  const channels = channelsList(user);
  let found = false;
  for (const ch of channels) {
    if (String(ch.username || "").toLowerCase() === username) {
      ch.status = "pending";
      ch.chat_id = null;
      if (opts?.title) ch.title = opts.title;
      ch.verified_at = null;
      found = true;
      break;
    }
  }
  if (!found) {
    channels.push({
      username,
      chat_id: null,
      title: opts?.title || (opts?.privateSlot ? "Private channel" : null),
      status: "pending",
      verified_at: null,
      private: Boolean(opts?.privateSlot || username.startsWith("private_")),
    });
  }
  await saveChannels(telegramId, channels);
  return (await listChannels(telegramId)).find((c) => c.username === username)!;
}

/** Prepare a private channel slot (no public @username required). */
export async function addPrivateChannelSlot(telegramId: number, label?: string | null) {
  const slug = `private_${Date.now().toString(36)}`;
  return addChannel(telegramId, slug, {
    title: String(label || "").trim() || "Private channel",
    privateSlot: true,
  });
}

export async function listChannels(telegramId: number) {
  const user = await getUser(telegramId);
  const out = channelsList(user);
  for (const ch of out) ch.telegram_id = telegramId;
  return out.reverse();
}

/**
 * Bot was added to a channel — store chat_id/title as `detected`.
 * Protection stays OFF until the user confirms in the portal.
 */
export async function markChannelDetected(
  telegramId: number,
  chatId: number,
  opts?: { username?: string | null; title?: string | null }
) {
  const now = nowIso();
  const channels = channelsList(await getUser(telegramId));
  const publicUser = String(opts?.username || "")
    .replace(/^@/, "")
    .toLowerCase();
  const key = publicUser || `private_${Math.abs(chatId)}`;
  const title = String(opts?.title || "").trim() || (publicUser ? `@${publicUser}` : "Channel");

  // Already linked to this chat_id?
  let updated: any = null;
  for (const ch of channels) {
    if (Number(ch.chat_id) === Number(chatId)) {
      ch.status = ch.status === "verified" ? "verified" : "detected";
      ch.title = title || ch.title;
      ch.username = publicUser || String(ch.username || key);
      ch.detected_at = now;
      if (ch.status !== "verified") ch.verified_at = null;
      updated = ch;
      break;
    }
  }

  // Claim empty pending private slot
  if (!updated) {
    for (const ch of channels) {
      const uname = String(ch.username || "").toLowerCase();
      if (ch.status === "pending" && !ch.chat_id && uname.startsWith("private_")) {
        ch.status = "detected";
        ch.chat_id = chatId;
        ch.title = title;
        ch.username = key;
        ch.private = !publicUser;
        ch.detected_at = now;
        ch.verified_at = null;
        updated = ch;
        break;
      }
    }
  }

  // Match by public @username pending
  if (!updated && publicUser) {
    for (const ch of channels) {
      if (String(ch.username || "").toLowerCase() === publicUser) {
        ch.status = "detected";
        ch.chat_id = chatId;
        ch.title = title || ch.title;
        ch.detected_at = now;
        ch.verified_at = null;
        updated = ch;
        break;
      }
    }
  }

  if (!updated) {
    updated = {
      username: key,
      chat_id: chatId,
      title,
      status: "detected",
      detected_at: now,
      verified_at: null,
      private: !publicUser,
    };
    channels.push(updated);
  }

  await saveChannels(telegramId, channels);
  updated.telegram_id = telegramId;
  return updated;
}

/** Portal confirm — turn a detected channel into verified/active. */
export async function confirmChannelDetected(telegramId: number, chatId: number) {
  const channels = channelsList(await getUser(telegramId));
  const now = nowIso();
  let updated: any = null;
  for (const ch of channels) {
    if (Number(ch.chat_id) === Number(chatId)) {
      ch.status = "verified";
      ch.verified_at = now;
      updated = ch;
      break;
    }
  }
  if (!updated) throw Object.assign(new Error("Channel not found — add the bot first"), { status: 404 });
  await saveChannels(telegramId, channels);
  updated.telegram_id = telegramId;
  return updated;
}

export async function markChannelVerified(
  telegramId: number,
  username: string,
  chatId: number,
  title?: string | null
) {
  username = username.replace(/^@/, "").toLowerCase();
  const now = nowIso();
  const channels = channelsList(await getUser(telegramId));
  let updated: any = null;
  for (const ch of channels) {
    if (String(ch.username || "").toLowerCase() === username) {
      ch.status = "verified";
      ch.chat_id = chatId;
      ch.title = title || ch.title;
      ch.verified_at = now;
      updated = ch;
      break;
    }
  }
  // Private portal slots: claim first pending private_* without chat_id
  if (!updated) {
    for (const ch of channels) {
      const uname = String(ch.username || "").toLowerCase();
      if (ch.status === "pending" && !ch.chat_id && uname.startsWith("private_")) {
        ch.status = "verified";
        ch.chat_id = chatId;
        ch.title = title || ch.title || "Private channel";
        // Keep a stable private key tied to real chat id
        ch.username = username.startsWith("private_") ? `private_${Math.abs(chatId)}` : username || uname;
        ch.verified_at = now;
        ch.private = true;
        updated = ch;
        break;
      }
    }
  }
  if (!updated) {
    updated = {
      username: username || `private_${Math.abs(chatId)}`,
      chat_id: chatId,
      title: title || "Private channel",
      status: "verified",
      verified_at: now,
      private: !username || username.startsWith("private_"),
    };
    channels.push(updated);
  }
  await saveChannels(telegramId, channels);
  updated.telegram_id = telegramId;
  return updated;
}

export async function listVerifiedChannelIds(): Promise<Set<number>> {
  const { data } = await getClient().from("users").select("*").eq("plan_status", "active");
  const ids = new Set<number>();
  for (const user of data || []) {
    // Local date check only — persistence happens in sweepExpiredPlans (2h)
    if (!isPlanLive(user)) continue;
    for (const ch of channelsList(user)) {
      if (ch.paused) continue;
      if (ch.status === "verified" && ch.chat_id != null) ids.add(Number(ch.chat_id));
    }
    if (
      user.channel_status === "verified" &&
      user.channel_chat_id &&
      !channelsList(user).some(
        (c) => Number(c.chat_id) === Number(user.channel_chat_id) && c.paused
      )
    ) {
      ids.add(Number(user.channel_chat_id));
    }
  }
  return ids;
}

export async function isChannelAllowed(chatId: number, username?: string | null) {
  const verified = await listVerifiedChannelIds();
  if (verified.has(chatId)) return true;
  const uname = (username || "").replace(/^@/, "").toLowerCase() || null;
  const { data } = await getClient().from("users").select("*").eq("plan_status", "active");
  for (const user of data || []) {
    for (const ch of channelsList(user)) {
      if (ch.status !== "pending") continue;
      if (uname && String(ch.username || "").toLowerCase() === uname) return true;
      if (ch.chat_id != null && Number(ch.chat_id) === chatId) return true;
    }
    if (
      user.channel_status === "pending" &&
      uname &&
      String(user.channel_username || "").toLowerCase() === uname
    ) {
      return true;
    }
  }
  return false;
}

export async function listAllChannels() {
  const { data } = await getClient().from("users").select("*").order("updated_at", { ascending: false });
  const out: any[] = [];
  for (const user of data || []) {
    applyExpiryInPlace(user);
    const tid = Number(user.telegram_id);
    const active = isPlanLive(user);
    let chans = channelsList(user);
    if (!chans.length && user.channel_username) {
      chans = [
        {
          username: user.channel_username,
          chat_id: user.channel_chat_id,
          title: user.channel_title,
          status: user.channel_status,
          verified_at: user.channel_verified_at,
        },
      ];
    }
    for (const ch of chans) {
      const status = ch.status || null;
      out.push({
        ...ch,
        telegram_id: tid,
        owner_username: user.username,
        plan_status: user.plan_status,
        selected_plan: user.selected_plan,
        has_active_subscription: active,
        paused: Boolean(ch.paused) || status === "paused",
        // Derived locally — avoids N+1 Supabase/Telegram calls per channel
        allowed_now:
          status === "verified" && active && !ch.paused && ch.chat_id != null
            ? true
            : status === "pending" && active,
      });
    }
  }
  return out;
}

export async function adminOverviewStats() {
  // One users table scan → derive customer + channel stats (no N+1)
  const { data } = await getClient().from("users").select("*").order("updated_at", { ascending: false });
  const rows = data || [];
  let portalLogins: Record<number, { username: string; password: string }> = {};
  try {
    portalLogins = await listCustomerAccounts();
  } catch {
    portalLogins = {};
  }
  const users = rows.map((user) => {
    applyExpiryInPlace(user);
    const expiresAt = resolveExpiresAt(user);
    const startedAt = resolveStartedAt(user);
    const portal = portalLogins[Number(user.telegram_id)] || null;
    return {
      telegram_id: user.telegram_id,
      username: user.username,
      first_name: user.first_name,
      flow_state: user.flow_state,
      selected_plan: user.selected_plan,
      plan_status: user.plan_status,
      payment_status: user.payment_status,
      payment_amount: user.payment_amount,
      paid_at: user.paid_at,
      plan_started_at: startedAt,
      plan_expires_at: expiresAt,
      days_remaining: daysRemaining(expiresAt),
      channel_username: user.channel_username,
      channel_chat_id: user.channel_chat_id,
      channel_title: user.channel_title,
      channel_status: user.channel_status,
      channel_verified_at: user.channel_verified_at,
      portal_username: portal?.username || null,
      portal_password: portal?.password || null,
      updated_at: user.updated_at,
      created_at: user.created_at,
    };
  });
  const channels: any[] = [];
  for (const user of rows) {
    applyExpiryInPlace(user);
    const tid = Number(user.telegram_id);
    const active = isPlanLive(user);
    let chans = channelsList(user);
    if (!chans.length && user.channel_username) {
      chans = [
        {
          username: user.channel_username,
          chat_id: user.channel_chat_id,
          title: user.channel_title,
          status: user.channel_status,
          verified_at: user.channel_verified_at,
        },
      ];
    }
    for (const ch of chans) {
      channels.push({
        ...ch,
        telegram_id: tid,
        owner_username: user.username,
        plan_status: user.plan_status,
        selected_plan: user.selected_plan,
        has_active_subscription: active,
        allowed_now:
          ch.status === "verified" && active && ch.chat_id != null
            ? true
            : ch.status === "pending" && active,
      });
    }
  }
  return {
    users,
    channels,
    stats: {
      customers: users.length,
      active_plans: users.filter((u) => u.plan_status === "active").length,
      pending_payment: users.filter((u) => u.payment_status === "pending").length,
      verified_channels: channels.filter((c) => c.status === "verified" && !c.paused).length,
      pending_channels: channels.filter((c) => c.status === "pending").length,
      paused_channels: channels.filter((c) => c.paused || c.status === "paused").length,
    },
  };
}

export async function getChannelByChatId(chatId: number) {
  return (await listAllChannels()).find((c) => c.chat_id != null && Number(c.chat_id) === chatId) || null;
}

export async function revokeChannel(chatId?: number | null, username?: string | null) {
  let target =
    chatId != null
      ? await getChannelByChatId(chatId)
      : (await listAllChannels()).find(
          (c) => String(c.username || "").toLowerCase() === String(username || "").replace(/^@/, "").toLowerCase()
        );
  if (!target) return null;
  const tid = Number(target.telegram_id);
  const uname = String(target.username || "").toLowerCase();
  const channels = channelsList(await getUser(tid));
  let revoked: any = null;
  for (const ch of channels) {
    if (
      String(ch.username || "").toLowerCase() === uname ||
      (chatId != null && ch.chat_id != null && Number(ch.chat_id) === chatId)
    ) {
      ch.status = "revoked";
      revoked = ch;
    }
  }
  if (!revoked) return null;
  await saveChannels(tid, channels);
  revoked.telegram_id = tid;
  return revoked;
}

export async function getOperatorByUsername(username: string) {
  const { data } = await getClient()
    .from("operators")
    .select("*")
    .eq("username", username.trim().toLowerCase())
    .limit(1);
  return data?.[0] || null;
}

export async function createOperator(username: string, password: string) {
  const { data, error } = await getClient()
    .from("operators")
    .insert({
      username: username.trim().toLowerCase(),
      password,
      created_at: nowIso(),
      updated_at: nowIso(),
    })
    .select("*")
    .limit(1);
  if (error) throw error;
  return data![0];
}

function randomToken(len: number, alphabet: string): string {
  const bytes = crypto.randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) out += alphabet[bytes[i]! % alphabet.length];
  return out;
}

/** Unpredictable portal username — not derived from Telegram ID. */
function randomUsername(len = 8): string {
  // lowercase + digits, no ambiguous chars; starts with a letter
  const letters = "abcdefghijkmnopqrstuvwxyz";
  const rest = "abcdefghijkmnopqrstuvwxyz23456789";
  return randomToken(1, letters) + randomToken(len - 1, rest);
}

function randomPassword(len = 12): string {
  return randomToken(len, "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789");
}

export type CustomerCredentials = {
  telegram_id: number;
  username: string;
  password: string;
  /** True when this Telegram already had a portal login (renewal / second purchase). */
  returning: boolean;
};

async function allocateUniqueUsername(): Promise<string> {
  for (let attempt = 0; attempt < 12; attempt++) {
    const candidate = randomUsername(8);
    const { data } = await getClient()
      .from("customer_accounts")
      .select("telegram_id")
      .eq("username", candidate)
      .maybeSingle();
    if (!data) return candidate;
  }
  // Extremely unlikely collision fallback
  return randomUsername(10) + randomToken(4, "23456789");
}

/**
 * Portal login — random username + password (not guessable from Telegram ID).
 * Same person keeps the same credentials on renew.
 */
export async function issueCustomerCredentials(
  telegramId: number,
  _preferredUsername?: string | null
): Promise<CustomerCredentials> {
  const tid = Number(telegramId);

  const existing = await getClient()
    .from("customer_accounts")
    .select("telegram_id,username,password")
    .eq("telegram_id", tid)
    .maybeSingle();

  if (existing.data?.telegram_id != null) {
    const keepUser = String(existing.data.username || "").trim().toLowerCase();
    const keepPass = String(existing.data.password || "");
    // Returning buyer: never rotate unless credentials are broken
    if (keepUser && keepPass) {
      return {
        telegram_id: tid,
        username: keepUser,
        password: keepPass,
        returning: true,
      };
    }
    const username = keepUser || (await allocateUniqueUsername());
    const password = keepPass || randomPassword(12);
    await getClient()
      .from("customer_accounts")
      .update({ username, password, updated_at: nowIso() })
      .eq("telegram_id", tid);
    return { telegram_id: tid, username, password, returning: true };
  }

  const username = await allocateUniqueUsername();
  const password = randomPassword(12);
  const { error } = await getClient().from("customer_accounts").insert({
    telegram_id: tid,
    username,
    password,
    created_at: nowIso(),
    updated_at: nowIso(),
  });
  if (error) throw error;
  return { telegram_id: tid, username, password, returning: false };
}

export async function authenticateCustomer(username: string, password: string) {
  const { data, error } = await getClient()
    .from("customer_accounts")
    .select("telegram_id,username,password")
    .eq("username", username.trim().toLowerCase())
    .maybeSingle();
  if (error) throw error;
  if (!data || String(data.password || "") !== password) return null;
  return { telegram_id: Number(data.telegram_id), username: String(data.username) };
}

export async function getCustomerAccount(telegramId: number) {
  const { data } = await getClient()
    .from("customer_accounts")
    .select("telegram_id,username,password,created_at,updated_at")
    .eq("telegram_id", telegramId)
    .maybeSingle();
  return data || null;
}

/** Map of telegram_id → portal login (plaintext) for admin UI. */
export async function listCustomerAccounts(): Promise<
  Record<number, { username: string; password: string }>
> {
  const { data, error } = await getClient()
    .from("customer_accounts")
    .select("telegram_id,username,password");
  if (error) throw error;
  const out: Record<number, { username: string; password: string }> = {};
  for (const row of data || []) {
    out[Number(row.telegram_id)] = {
      username: String(row.username),
      password: String(row.password || ""),
    };
  }
  return out;
}

/** Landing “I’ve paid” → sync users row as pending review. */
export async function syncUserFromWebOrder(
  order: {
    telegram_id: string | number;
    full_name?: string;
    plan_code?: string;
    channel_count?: number;
    channels?: unknown;
    expected_amount_usdt?: number | string;
  },
  resolved?: { telegramId: number; username?: string | null }
): Promise<void> {
  const tid = Number(resolved?.telegramId ?? order.telegram_id);
  if (!Number.isFinite(tid) || tid <= 0) {
    throw new Error("Invalid telegram_id — resolve @username before sync");
  }
  const planCode = String(order.plan_code || "1ch");
  const plan = PLANS[planCode];
  const fromOrder = Number(order.channel_count) || 0;
  const channelSlots =
    fromOrder > 0 ? fromOrder : Number(plan?.max_channels) || 1;
  const channelUsernames = Array.isArray(order.channels)
    ? order.channels.map((c) => String(c).replace(/^@/, "").toLowerCase()).filter(Boolean)
    : [];
  const channels = channelUsernames.map((username) => ({
    username,
    chat_id: null,
    title: null,
    status: "pending",
    verified_at: null,
  }));
  const amount = Math.round(Number(order.expected_amount_usdt) || 0);
  const existing = await getUser(tid);
  const firstName = String(order.full_name || existing?.first_name || "").trim() || null;
  const username =
    (resolved?.username ? String(resolved.username).replace(/^@/, "").toLowerCase() : null) ||
    existing?.username ||
    null;
  const payload: Record<string, unknown> = {
    telegram_id: tid,
    username,
    first_name: firstName,
    selected_plan: planCode,
    plan_status: "pending_payment",
    payment_status: "pending",
    payment_amount: amount || null,
    payment_method: "usdt_trc20",
    flow_state: "await_payment",
    channel_username: channels[0]?.username || null,
    channel_status: channels[0] ? "pending" : null,
    channels,
    updated_at: nowIso(),
    ...(existing ? {} : { created_at: nowIso() }),
  };
  // Optional column — ignore if schema has no channel_slots yet
  try {
    payload.channel_slots = channelSlots;
    const { error } = await getClient().from("users").upsert(payload, { onConflict: "telegram_id" });
    if (error && /channel_slots/i.test(error.message)) {
      delete payload.channel_slots;
      const retry = await getClient().from("users").upsert(payload, { onConflict: "telegram_id" });
      if (retry.error) throw retry.error;
    } else if (error) {
      throw error;
    }
  } catch (err: any) {
    if (/channel_slots/i.test(String(err?.message || err))) {
      delete payload.channel_slots;
      const { error } = await getClient().from("users").upsert(payload, { onConflict: "telegram_id" });
      if (error) throw error;
    } else {
      throw err;
    }
  }
}

/** Persist resolved numeric id on the order after @username → getChat. */
export async function setWebOrderTelegramId(publicId: string, telegramId: string | number) {
  const { error } = await getClient()
    .from("web_orders")
    .update({ telegram_id: String(telegramId), updated_at: nowIso() })
    .eq("public_id", publicId);
  if (error) throw error;
}

export async function listSubmittedWebOrders() {
  const { data, error } = await getClient()
    .from("web_orders")
    .select(
      "public_id,full_name,telegram_id,plan_code,plan_label,channel_count,channels,expected_amount_usdt,status,submitted_at,created_at,pay_address"
    )
    .eq("status", "submitted")
    .order("submitted_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function markWebOrderPaid(publicId: string, txId?: string | null) {
  const { data, error } = await getClient()
    .from("web_orders")
    .update({
      status: "paid",
      paid_at: nowIso(),
      tx_id: txId || null,
      updated_at: nowIso(),
    })
    .eq("public_id", publicId)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Decline a submitted payment claim (no USDT found). */
export async function markWebOrderDeclined(publicId: string, reason?: string | null) {
  const { data, error } = await getClient()
    .from("web_orders")
    .update({
      status: "cancelled",
      updated_at: nowIso(),
      ...(reason ? { tx_id: `declined:${String(reason).slice(0, 120)}` } : {}),
    })
    .eq("public_id", publicId)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getWebOrder(publicId: string) {
  const { data, error } = await getClient()
    .from("web_orders")
    .select("*")
    .eq("public_id", publicId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function countOpenWebOrders(telegramId: string, sinceIso: string): Promise<number> {
  const { count, error } = await getClient()
    .from("web_orders")
    .select("id", { count: "exact", head: true })
    .eq("telegram_id", telegramId)
    .in("status", ["awaiting_payment", "submitted"])
    .gte("created_at", sinceIso);
  if (error) throw error;
  return count ?? 0;
}

export async function insertWebOrder(row: Record<string, unknown>) {
  const { data, error } = await getClient()
    .from("web_orders")
    .insert({ ...row, updated_at: nowIso() })
    .select("*")
    .single();
  if (error) throw error;
  return data as Record<string, unknown>;
}

/** True when this Telegram identity already has portal credentials. */
export async function hasPortalLoginForIdentity(storedTelegramId: string): Promise<boolean> {
  const needle = String(storedTelegramId || "")
    .trim()
    .toLowerCase();
  if (!needle) return false;
  let tid = NaN;
  if (/^\d{5,15}$/.test(needle)) {
    tid = Number(needle);
  } else {
    const byName = await findUserByUsername(needle);
    if (byName?.telegram_id != null) tid = Number(byName.telegram_id);
  }
  if (!Number.isFinite(tid) || tid <= 0) return false;
  const acc = await getCustomerAccount(tid);
  return Boolean(acc?.username);
}

/** Landing “I’ve paid” — claim only; admin still approves. */
export async function markWebOrderSubmitted(publicId: string) {
  const { data, error } = await getClient()
    .from("web_orders")
    .update({
      status: "submitted",
      submitted_at: nowIso(),
      updated_at: nowIso(),
    })
    .eq("public_id", publicId)
    .eq("status", "awaiting_payment")
    .select("*")
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function listUsersAdmin() {
  const { data } = await getClient()
    .from("users")
    .select(
      "telegram_id,username,first_name,flow_state,selected_plan,plan_status,payment_status,payment_amount,paid_at,channel_username,channel_chat_id,channel_title,channel_status,channel_verified_at,updated_at,created_at"
    )
    .order("updated_at", { ascending: false });
  return data || [];
}

export async function profileSummary(telegramId: number) {
  const user = await getUser(telegramId);
  if (!user) return "No profile yet. Send /start";
  const channels = await listChannels(telegramId);
  const plan = PLANS[user.selected_plan || ""] || {};
  const lines = [
    "Your profile",
    `Name: ${user.first_name || "—"}`,
    user.username ? `Telegram: @${user.username}` : "Telegram: —",
    `Plan: ${(plan as any).name || user.selected_plan || "—"} (${user.plan_status || "none"})`,
    `Payment: ${user.payment_status || "none"}${user.payment_amount != null ? ` · ₹${user.payment_amount}` : ""}`,
  ];
  if (user.paid_at) {
    try {
      lines.push(
        `Paid: ${new Date(user.paid_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`
      );
    } catch {
      lines.push(`Paid: ${String(user.paid_at).slice(0, 10)}`);
    }
  }
  lines.push("Channels:");
  if (!channels.length) lines.push("• none yet");
  else {
    for (const ch of channels) {
      let bit = `• @${ch.username} · ${ch.status}`;
      if (ch.title) bit += ` · ${ch.title}`;
      lines.push(bit);
    }
  }
  return lines.join("\n");
}

export type ChannelTipRow = {
  chat_id: number;
  message_id: number;
  tip_text: string;
  photo_file_id: string | null;
  created_at?: string;
  expires_at: string;
};

/**
 * Tip lifetime in ms. `TIP_TTL_MS` env wins (for short tests, e.g. 60000).
 * Else app_settings.tip_ttl_hours (default 24h).
 */
export async function tipTtlMs(): Promise<number> {
  const raw = String(process.env.TIP_TTL_MS || "").trim();
  if (raw) {
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 5_000) return Math.floor(n);
  }
  const settings = await getAppSettings();
  return Math.max(1, settings.tip_ttl_hours) * 60 * 60 * 1000;
}

/** Upsert tip for ephemeral reveal (multi-channel). */
export async function upsertTip(
  chatId: number,
  messageId: number,
  tipText: string,
  photoFileId?: string | null
): Promise<void> {
  const ttlMs = await tipTtlMs();
  const expires = new Date(Date.now() + ttlMs).toISOString();
  const { error } = await getClient().from("channel_tips").upsert(
    {
      chat_id: chatId,
      message_id: messageId,
      tip_text: tipText || "",
      photo_file_id: photoFileId || null,
      expires_at: expires,
      created_at: nowIso(),
    },
    { onConflict: "chat_id,message_id" }
  );
  if (error) throw error;
}

export async function getTipRow(
  chatId: number,
  messageId: number
): Promise<ChannelTipRow | null> {
  const { data, error } = await getClient()
    .from("channel_tips")
    .select("chat_id,message_id,tip_text,photo_file_id,created_at,expires_at")
    .eq("chat_id", chatId)
    .eq("message_id", messageId)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const expiresAt = new Date(data.expires_at).getTime();
  if (Number.isFinite(expiresAt) && expiresAt < Date.now()) {
    void (async () => {
      try {
        await getClient()
          .from("channel_tips")
          .delete()
          .eq("chat_id", chatId)
          .eq("message_id", messageId);
      } catch {
        /* ignore */
      }
    })();
    return null;
  }
  return data as ChannelTipRow;
}

/** Expired tip keys only — indexed on expires_at, no tip body loaded. */
export async function listExpiredTips(limit = 40): Promise<
  Array<{ chat_id: number; message_id: number }>
> {
  const { data, error } = await getClient()
    .from("channel_tips")
    .select("chat_id,message_id")
    .lt("expires_at", nowIso())
    .order("expires_at", { ascending: true })
    .limit(Math.min(200, Math.max(1, limit)));
  if (error) throw error;
  return (data || []).map((r) => ({
    chat_id: Number(r.chat_id),
    message_id: Number(r.message_id),
  }));
}

export async function deleteTipRow(chatId: number, messageId: number): Promise<void> {
  const { error } = await getClient()
    .from("channel_tips")
    .delete()
    .eq("chat_id", chatId)
    .eq("message_id", messageId);
  if (error) throw error;
}

/**
 * DB-only prune (no Telegram). Prefer sweepExpiredChannelTips in the poller.
 * Kept for scripts / fallback.
 */
export async function pruneExpiredTips(): Promise<number> {
  const { data, error } = await getClient()
    .from("channel_tips")
    .delete()
    .lt("expires_at", nowIso())
    .select("chat_id");
  if (error) throw error;
  return Array.isArray(data) ? data.length : 0;
}

/* ── Audience ledger (join/leave while bot is admin) ───────────── */

const PRESENT_STATUSES = new Set(["member", "administrator", "creator", "restricted"]);

export type AudienceMemberUpsert = {
  chatId: number;
  userId: number;
  username?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  languageCode?: string | null;
  isPremium?: boolean;
  isBot?: boolean;
  status: string;
  chatType?: string | null;
  chatUsername?: string | null;
  chatTitle?: string | null;
  ownerTelegramId?: number | null;
  source?: string;
  tags?: string[];
};

function normalizeTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  return tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 40);
}

export async function upsertAudienceMember(input: AudienceMemberUpsert) {
  const chatId = Number(input.chatId);
  const userId = Number(input.userId);
  if (!Number.isFinite(chatId) || !Number.isFinite(userId) || userId <= 0) return null;

  const status = String(input.status || "member").toLowerCase();
  const isPresent = PRESENT_STATUSES.has(status);
  const now = nowIso();
  const username = input.username ? String(input.username).replace(/^@/, "").toLowerCase() : null;

  const { data: existing } = await getClient()
    .from("audience_members")
    .select("tags,bot_started,joined_at,invite_privacy,first_seen_at")
    .eq("chat_id", chatId)
    .eq("user_id", userId)
    .maybeSingle();

  let botStarted = Boolean(existing?.bot_started);
  if (!botStarted) {
    try {
      const known = await getUser(userId);
      if (known) botStarted = true;
    } catch {
      /* ignore */
    }
  }

  const prevTags = normalizeTags(existing?.tags);
  const extraTags = normalizeTags(input.tags);
  const tags = Array.from(new Set([...prevTags, ...extraTags]));

  const row: Record<string, unknown> = {
    chat_id: chatId,
    user_id: userId,
    username,
    first_name: input.firstName ? String(input.firstName).slice(0, 128) : null,
    last_name: input.lastName ? String(input.lastName).slice(0, 128) : null,
    language_code: input.languageCode ? String(input.languageCode).slice(0, 16) : null,
    is_premium: Boolean(input.isPremium),
    is_bot: Boolean(input.isBot),
    status,
    is_present: isPresent,
    chat_type: input.chatType ? String(input.chatType) : null,
    chat_username: input.chatUsername
      ? String(input.chatUsername).replace(/^@/, "").toLowerCase()
      : null,
    chat_title: input.chatTitle ? String(input.chatTitle).slice(0, 256) : null,
    owner_telegram_id:
      input.ownerTelegramId != null && Number.isFinite(Number(input.ownerTelegramId))
        ? Number(input.ownerTelegramId)
        : null,
    tags,
    source: input.source || "chat_member",
    last_seen_at: now,
    updated_at: now,
    invite_privacy: existing?.invite_privacy || "unknown",
    bot_started: botStarted,
    first_seen_at: existing?.first_seen_at || now,
  };

  if (isPresent) {
    row.joined_at = existing?.joined_at || now;
    row.left_at = null;
  } else {
    // Leave-first (joined before bot was admin): still a real DB row — keep first_seen,
    // preserve any prior joined_at, always stamp left_at / last_seen.
    row.left_at = now;
    if (existing?.joined_at) row.joined_at = existing.joined_at;
  }

  // Don't wipe profile fields on leave if Telegram omitted them
  if (!isPresent && existing) {
    if (!row.username && existing.username) row.username = existing.username;
    if (!row.first_name && existing.first_name) row.first_name = existing.first_name;
    if (!row.last_name && existing.last_name) row.last_name = existing.last_name;
  }

  const { data, error } = await getClient()
    .from("audience_members")
    .upsert(row, { onConflict: "chat_id,user_id" })
    .select("*")
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Mark every ledger row for this Telegram user as bot-started (DM-able). */
export async function markAudienceBotStarted(userId: number) {
  const tid = Number(userId);
  if (!Number.isFinite(tid) || tid <= 0) return;
  const { error } = await getClient()
    .from("audience_members")
    .update({ bot_started: true, updated_at: nowIso() })
    .eq("user_id", tid);
  if (error) throw error;
}

type AudienceChatCounts = {
  active: number;
  left: number;
  total: number;
  bot_started: number;
};

async function audienceHeadCount(
  chatId: number | null,
  extra?: { is_present?: boolean; bot_started?: boolean }
): Promise<number> {
  let q = getClient()
    .from("audience_members")
    .select("chat_id", { count: "exact", head: true })
    .eq("is_bot", false);
  if (chatId != null) q = q.eq("chat_id", chatId);
  if (extra?.is_present != null) q = q.eq("is_present", extra.is_present);
  if (extra?.bot_started != null) q = q.eq("bot_started", extra.bot_started);
  const { count, error } = await q;
  if (error) throw error;
  return Number(count || 0);
}

/** Exact DB totals for one channel (not capped by PostgREST row limit). */
export async function countAudienceForChat(chatId: number): Promise<AudienceChatCounts> {
  const id = Number(chatId);
  if (!Number.isFinite(id)) return { active: 0, left: 0, total: 0, bot_started: 0 };
  const [total, active, left, bot_started] = await Promise.all([
    audienceHeadCount(id),
    audienceHeadCount(id, { is_present: true }),
    audienceHeadCount(id, { is_present: false }),
    audienceHeadCount(id, { bot_started: true }),
  ]);
  return { total, active, left, bot_started };
}

/**
 * Exact per-chat totals. Pass chatIds (verified channels) to avoid scanning the whole table
 * with the default 1000-row page limit (which under-counted GFCRICKET badly).
 */
export async function countAudienceByChat(
  chatIds?: number[]
): Promise<Record<number, AudienceChatCounts>> {
  const ids = (chatIds || [])
    .map(Number)
    .filter((n) => Number.isFinite(n));
  if (ids.length) {
    const entries = await Promise.all(
      ids.map(async (chatId) => [chatId, await countAudienceForChat(chatId)] as const)
    );
    return Object.fromEntries(entries);
  }

  // Fallback: page through all rows (correct, slower).
  const out: Record<number, AudienceChatCounts> = {};
  const page = 1000;
  let from = 0;
  for (;;) {
    const { data, error } = await getClient()
      .from("audience_members")
      .select("chat_id,is_present,bot_started,is_bot")
      .range(from, from + page - 1);
    if (error) throw error;
    const rows = data || [];
    if (!rows.length) break;
    for (const row of rows) {
      const chatId = Number(row.chat_id);
      if (!Number.isFinite(chatId) || row.is_bot) continue;
      if (!out[chatId]) out[chatId] = { active: 0, left: 0, total: 0, bot_started: 0 };
      out[chatId].total += 1;
      if (row.is_present) out[chatId].active += 1;
      else out[chatId].left += 1;
      if (row.bot_started) out[chatId].bot_started += 1;
    }
    if (rows.length < page) break;
    from += page;
  }
  return out;
}

export async function audienceLedgerStats() {
  const [people_rows, people_active, people_left, people_bot_started] = await Promise.all([
    audienceHeadCount(null),
    audienceHeadCount(null, { is_present: true }),
    audienceHeadCount(null, { is_present: false }),
    audienceHeadCount(null, { bot_started: true }),
  ]);
  // Distinct chats: light page of chat_id only
  const chats = new Set<number>();
  const page = 1000;
  let from = 0;
  for (;;) {
    const { data, error } = await getClient()
      .from("audience_members")
      .select("chat_id,is_bot")
      .range(from, from + page - 1);
    if (error) throw error;
    const rows = data || [];
    if (!rows.length) break;
    for (const row of rows) {
      if (row.is_bot) continue;
      const id = Number(row.chat_id);
      if (Number.isFinite(id)) chats.add(id);
    }
    if (rows.length < page) break;
    from += page;
  }
  return {
    people_rows,
    people_active,
    people_left,
    people_bot_started,
    chats_tracked: chats.size,
  };
}

/** Recent members only (showcase). Full totals come from countAudienceForChat. */
export async function listAudienceMembers(chatId: number, limit = 80) {
  const id = Number(chatId);
  if (!Number.isFinite(id)) return [];
  const { data, error } = await getClient()
    .from("audience_members")
    .select(
      "chat_id,user_id,username,first_name,last_name,language_code,is_premium,is_bot,status,is_present,invite_privacy,bot_started,tags,joined_at,left_at,first_seen_at,last_seen_at,updated_at"
    )
    .eq("chat_id", id)
    .eq("is_bot", false)
    .order("last_seen_at", { ascending: false, nullsFirst: false })
    .limit(Math.min(200, Math.max(1, limit)));
  if (error) throw error;
  const rows = data || [];
  const eventAt = (m: any) => {
    const raw = m.last_seen_at || m.left_at || m.joined_at || m.first_seen_at || m.updated_at;
    return raw ? new Date(raw).getTime() : 0;
  };
  return rows.slice().sort((a: any, b: any) => {
    if (Boolean(a.is_present) !== Boolean(b.is_present)) {
      return a.is_present ? -1 : 1;
    }
    return eventAt(b) - eventAt(a);
  });
}

export type AudienceDayAdd = { day: string; added: number };

/**
 * Per-day first-seen counts for admin (no individual member rows).
 * UTC days, newest first; empty days omitted.
 */
export async function listAudienceDailyAdds(
  chatId: number,
  days = 90
): Promise<AudienceDayAdd[]> {
  const id = Number(chatId);
  if (!Number.isFinite(id)) return [];
  const span = Math.min(180, Math.max(7, Math.floor(days)));
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

  const jobs: { day: string; start: string; end: string }[] = [];
  for (let i = 0; i < span; i++) {
    const startMs = todayUtc - i * 86_400_000;
    const endMs = startMs + 86_400_000;
    jobs.push({
      day: new Date(startMs).toISOString().slice(0, 10),
      start: new Date(startMs).toISOString(),
      end: new Date(endMs).toISOString(),
    });
  }

  const countDay = async (start: string, end: string) => {
    const { count, error } = await getClient()
      .from("audience_members")
      .select("chat_id", { count: "exact", head: true })
      .eq("chat_id", id)
      .eq("is_bot", false)
      .gte("first_seen_at", start)
      .lt("first_seen_at", end);
    if (error) throw error;
    return Number(count || 0);
  };

  const out: AudienceDayAdd[] = [];
  for (let i = 0; i < jobs.length; i += 20) {
    const slice = jobs.slice(i, i + 20);
    const counts = await Promise.all(slice.map((j) => countDay(j.start, j.end)));
    slice.forEach((j, idx) => {
      const added = counts[idx] || 0;
      if (added > 0) out.push({ day: j.day, added });
    });
  }
  return out;
}

/**
 * Copy tracker join/leave rows into audience_members when the protection bot
 * missed them (kicked / chat not found). Preserves tracker first_seen_at so
 * daily adds on the admin channel page stay accurate.
 */
export async function syncAudienceFromTracker(chatId?: number) {
  const filterChat = chatId != null && Number.isFinite(Number(chatId)) ? Number(chatId) : null;
  const protectionIds = new Set(
    (await listAllChannels())
      .map((c) => Number(c.chat_id))
      .filter((n) => Number.isFinite(n))
  );
  if (filterChat != null && !protectionIds.has(filterChat)) {
    return { scanned: 0, inserted: 0, updated: 0 };
  }
  const page = 500;
  let from = 0;
  let scanned = 0;
  let inserted = 0;
  let updated = 0;

  const channelMeta = new Map<
    number,
    { title?: string | null; username?: string | null; chatType?: string | null; ownerTelegramId?: number | null }
  >();

  async function metaFor(id: number) {
    if (channelMeta.has(id)) return channelMeta.get(id)!;
    let title: string | null = null;
    let username: string | null = null;
    let chatType: string | null = "channel";
    let ownerTelegramId: number | null = null;
    try {
      const { data } = await getClient()
        .from("tracker_channels")
        .select("title,username,chat_type")
        .eq("chat_id", id)
        .maybeSingle();
      title = data?.title || null;
      username = data?.username || null;
      chatType = data?.chat_type || "channel";
    } catch {
      /* tracker tables optional */
    }
    try {
      const owned = await getChannelByChatId(id);
      if (owned?.telegram_id != null) ownerTelegramId = Number(owned.telegram_id);
      if (!title && owned?.title) title = owned.title;
      if (!username && owned?.username) username = owned.username;
    } catch {
      /* ignore */
    }
    const meta = { title, username, chatType, ownerTelegramId };
    channelMeta.set(id, meta);
    return meta;
  }

  for (;;) {
    let q = getClient()
      .from("tracker_members")
      .select(
        "chat_id,user_id,username,first_name,last_name,language_code,is_premium,is_bot,status,is_present,first_seen_at,last_seen_at,joined_at,left_at,updated_at"
      )
      .eq("is_bot", false)
      .order("chat_id", { ascending: true })
      .range(from, from + page - 1);
    if (filterChat != null) q = q.eq("chat_id", filterChat);
    const { data, error } = await q;
    if (error) throw error;
    const rows = (data || []).filter((row) => protectionIds.has(Number(row.chat_id)));
    if (!(data || []).length) break;

    const idsByChat = new Map<number, number[]>();
    for (const row of rows) {
      const cid = Number(row.chat_id);
      const uid = Number(row.user_id);
      if (!Number.isFinite(cid) || !Number.isFinite(uid)) continue;
      const list = idsByChat.get(cid) || [];
      list.push(uid);
      idsByChat.set(cid, list);
    }

    const existing = new Map<string, any>();
    for (const [cid, uids] of idsByChat) {
      const { data: found, error: findErr } = await getClient()
        .from("audience_members")
        .select("chat_id,user_id,last_seen_at,is_present,status,joined_at,first_seen_at")
        .eq("chat_id", cid)
        .in("user_id", uids);
      if (findErr) throw findErr;
      for (const row of found || []) {
        existing.set(`${row.chat_id}:${row.user_id}`, row);
      }
    }

    const inserts: Record<string, unknown>[] = [];
    for (const row of rows) {
      scanned += 1;
      const cid = Number(row.chat_id);
      const uid = Number(row.user_id);
      if (!Number.isFinite(cid) || !Number.isFinite(uid) || uid <= 0) continue;
      const key = `${cid}:${uid}`;
      const prev = existing.get(key);
      const meta = await metaFor(cid);
      const trackerSeen = row.last_seen_at || row.updated_at || row.first_seen_at;
      if (!prev) {
        inserts.push({
          chat_id: cid,
          user_id: uid,
          username: row.username || null,
          first_name: row.first_name || null,
          last_name: row.last_name || null,
          language_code: row.language_code || null,
          is_premium: Boolean(row.is_premium),
          is_bot: false,
          status: row.status || (row.is_present ? "member" : "left"),
          is_present: Boolean(row.is_present),
          chat_type: meta.chatType || "channel",
          chat_username: meta.username || null,
          chat_title: meta.title || null,
          owner_telegram_id: meta.ownerTelegramId,
          tags: row.is_present ? ["joined", "tracker"] : ["left", "tracker"],
          source: "tracker_sync",
          invite_privacy: "unknown",
          bot_started: false,
          first_seen_at: row.first_seen_at || trackerSeen,
          last_seen_at: trackerSeen,
          joined_at: row.joined_at || (row.is_present ? row.first_seen_at : null),
          left_at: row.is_present ? null : row.left_at || trackerSeen,
          updated_at: trackerSeen,
        });
        continue;
      }
      const prevSeen = prev.last_seen_at ? new Date(prev.last_seen_at).getTime() : 0;
      const nextSeen = trackerSeen ? new Date(trackerSeen).getTime() : 0;
      if (nextSeen > prevSeen) {
        const { error: upErr } = await getClient()
          .from("audience_members")
          .update({
            username: row.username || undefined,
            first_name: row.first_name || undefined,
            last_name: row.last_name || undefined,
            status: row.status || prev.status,
            is_present: Boolean(row.is_present),
            last_seen_at: trackerSeen,
            joined_at: prev.joined_at || row.joined_at || prev.first_seen_at,
            left_at: row.is_present ? null : row.left_at || trackerSeen,
            updated_at: trackerSeen,
          })
          .eq("chat_id", cid)
          .eq("user_id", uid);
        if (upErr) throw upErr;
        updated += 1;
      }
    }

    for (let i = 0; i < inserts.length; i += 200) {
      const slice = inserts.slice(i, i + 200);
      const { error: insErr } = await getClient()
        .from("audience_members")
        .upsert(slice, { onConflict: "chat_id,user_id" });
      if (insErr) throw insErr;
      inserted += slice.length;
    }

    if ((data || []).length < page) break;
    from += page;
  }

  return { scanned, inserted, updated };
}
