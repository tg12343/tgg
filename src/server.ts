import crypto from "node:crypto";
import express, { type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import * as auth from "./auth.js";
import * as botFlow from "./botFlow.js";
import { bffSharedSecret, botToken, env, portalBaseUrl, telegramMode, trackerBotToken } from "./config.js";
import * as db from "./db.js";
import {
  getBotId,
  getBotSnapshot,
  getBotUsername,
  handleUpdate,
  invalidateVerifiedCache,
  pollStatus,
  startTelegram,
  stopTelegram,
} from "./poller.js";
import * as trackerStore from "./tracker/store.js";
import { startTracker, stopTracker, trackerStatus } from "./tracker/poller.js";
import * as session from "./session.js";
import * as publicApi from "./publicApi.js";
import { resolveTelegramChat } from "./telegramIdentity.js";
import * as tg from "./tg.js";

function adminHeaders(req: Request) {
  return {
    adminToken: (req.header("x-admin-token") || req.header("X-Admin-Token") || null) as string | null,
    authorization: (req.header("authorization") || null) as string | null,
  };
}

function requireAdminMw(req: Request, _res: Response, next: NextFunction) {
  try {
    requireAdminOrThrow(req);
    next();
  } catch (err: any) {
    next(err);
  }
}

/** Vercel BFF only — blocks direct curl to /public/* without shared secret. */
function requireBffMw(req: Request, res: Response, next: NextFunction) {
  const expected = bffSharedSecret();
  if (!expected) {
    if (process.env.NODE_ENV === "production") {
      res.status(503).json({ ok: false, error: "BFF_SHARED_SECRET not configured on API" });
      return;
    }
    next();
    return;
  }
  const got = String(req.header("x-bff-secret") || "").trim();
  const a = Buffer.from(got);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(401).json({ ok: false, error: "Unauthorized" });
    return;
  }
  next();
}

function requireAdminOrThrow(req: Request) {
  return auth.requireAdmin(adminHeaders(req));
}

function parseChannelUsername(input: unknown): string | null {
  const raw = String(input || "").trim();
  if (!raw) return null;
  const match = /(?:https?:\/\/)?t\.me\/([A-Za-z0-9_]+)|@([A-Za-z0-9_]+)/i.exec(raw);
  const username = (match?.[1] || match?.[2] || "").replace(/^@/, "").toLowerCase();
  if (!username) return null;
  if (!/^[a-z0-9_]{4,32}$/.test(username)) return null;
  return username;
}

async function liveMemberCount(chatId: number): Promise<{
  count: number | null;
  error: string | null;
  source: "protection" | "tracker" | null;
}> {
  try {
    const count = await tg.getChatMemberCount(botToken(), chatId);
    return { count, error: null, source: "protection" };
  } catch (e: any) {
    const first = String(e?.message || e);
    const tracker = trackerBotToken();
    if (tracker) {
      try {
        const count = await tg.getChatMemberCount(tracker, chatId);
        return { count, error: null, source: "tracker" };
      } catch (e2: any) {
        return { count: null, error: first, source: null };
      }
    }
    return { count: null, error: first, source: null };
  }
}

function mergeDailyAdds(
  primary: { day: string; added: number }[],
  extra: { day: string; added: number }[]
) {
  const map = new Map<string, number>();
  for (const row of primary) map.set(row.day, Math.max(map.get(row.day) || 0, row.added || 0));
  for (const row of extra) map.set(row.day, Math.max(map.get(row.day) || 0, row.added || 0));
  return Array.from(map.entries())
    .map(([day, added]) => ({ day, added }))
    .sort((a, b) => (a.day < b.day ? 1 : -1));
}

/** Per-channel DB totals. Set live:true to also hit Telegram getChatMemberCount (slow). */
async function buildAudienceCoverage(channels: any[], opts: { live?: boolean } = {}) {
  let dbCounts: Record<
    number,
    { active: number; left: number; total: number; bot_started: number }
  > = {};
  let ledger = {
    people_rows: 0,
    people_active: 0,
    people_left: 0,
    people_bot_started: 0,
    chats_tracked: 0,
  };
  const verified = channels.filter(
    (c) => c.status === "verified" && c.chat_id != null && !c.paused
  );
  const verifiedIds = verified
    .map((c) => Number(c.chat_id))
    .filter((n) => Number.isFinite(n));

  try {
    [dbCounts, ledger] = await Promise.all([
      db.countAudienceByChat(verifiedIds),
      db.audienceLedgerStats(),
    ]);
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || "audience_members missing — run supabase/audience_members.sql",
      ledger,
      channels: [],
    };
  }

  const withCounts = await Promise.all(
    verified.map(async (c) => {
      const chatId = Number(c.chat_id);
      const stored = dbCounts[chatId] || { active: 0, left: 0, total: 0, bot_started: 0 };
      let telegramCount: number | null = null;
      let telegramError: string | null = null;
      let telegramSource: "protection" | "tracker" | null = null;
      if (opts.live) {
        const live = await liveMemberCount(chatId);
        telegramCount = live.count;
        telegramError = live.error;
        telegramSource = live.source;
      }
      const coverage =
        telegramCount && telegramCount > 0
          ? Math.min(100, Math.round((stored.active / telegramCount) * 100))
          : stored.active > 0
            ? 100
            : 0;
      return {
        chat_id: chatId,
        title: c.title || c.username || String(chatId),
        username: c.username || null,
        owner_telegram_id: c.telegram_id ?? null,
        owner_username: c.owner_username || null,
        plan_status: c.plan_status || null,
        telegram_count: telegramCount,
        telegram_error: telegramError,
        telegram_count_source: telegramSource,
        protection_bot_in_channel: opts.live ? telegramSource === "protection" : null,
        db_active: stored.active,
        db_left: stored.left,
        db_total_seen: stored.total,
        db_bot_started: stored.bot_started,
        coverage_pct: coverage,
      };
    })
  );

  return { ok: true, error: null as string | null, ledger, channels: withCounts };
}

async function resolvePostChannel(channel?: string | number | null) {
  if (channel != null && String(channel).trim()) return channel;
  const verified = await db.listVerifiedChannelIds();
  if (!verified.size) {
    throw Object.assign(
      new Error(
        "No verified channels in Supabase yet. Complete bot /start → verify first, or pass channel=@username."
      ),
      { status: 400 }
    );
  }
  return verified.values().next().value!;
}

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "1mb" }));
  app.use((_req, res, next) => {
    res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
    next();
  });

  app.get("/", (_req, res) => {
    res.json({ ok: true });
  });

  /** Public landing checkout — Vercel BFF proxies here; only Hostinger holds Supabase keys. */
  app.post("/public/checkout/create", requireBffMw, async (req, res, next) => {
    try {
      const result = await publicApi.checkoutCreate(req.body || {}, req);
      if (result.headers) {
        for (const [k, v] of Object.entries(result.headers)) res.setHeader(k, v);
      }
      res.status(result.status).json(result.body);
    } catch (err) {
      next(err);
    }
  });

  app.post("/public/checkout/mark-paid", requireBffMw, async (req, res, next) => {
    try {
      const result = await publicApi.checkoutMarkPaid(req.body || {});
      res.status(result.status).json(result.body);
    } catch (err) {
      next(err);
    }
  });

  app.post("/public/portal/login", requireBffMw, async (req, res, next) => {
    try {
      const result = await publicApi.portalLogin(req.body || {});
      res.status(result.status).json(result.body);
    } catch (err) {
      next(err);
    }
  });

  app.get("/portal/users/:telegramId/me", requireAdminMw, async (req, res, next) => {
    try {
      const telegramId = Number(req.params.telegramId);
      const result = await publicApi.portalProfile(telegramId);
      res.status(result.status).json(result.body);
    } catch (err) {
      next(err);
    }
  });

  app.post("/telegram/webhook", async (req, res, next) => {
    try {
      if (telegramMode() !== "webhook") {
        res.status(503).json({ detail: "Webhook mode disabled" });
        return;
      }
      const expected = env("WEBHOOK_SECRET");
      const got = req.header("x-telegram-bot-api-secret-token") || "";
      if (expected) {
        if (
          got.length !== expected.length ||
          !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected))
        ) {
          res.status(401).json({ detail: "Bad webhook secret" });
          return;
        }
      }
      if (getBotId() == null) {
        res.status(503).json({ detail: "Bot not booted" });
        return;
      }
      await handleUpdate(botToken(), req.body);
      pollStatus.last_error = null;
      res.json({ ok: true });
    } catch (err) {
      pollStatus.last_error = String((err as any)?.message || err);
      next(err);
    }
  });

  app.post("/admin/auth/login", async (req, res, next) => {
    try {
      const username = String(req.body?.username || "");
      const password = String(req.body?.password || "");
      if (!username || !password) {
        res.status(400).json({ detail: "username and password required" });
        return;
      }
      const op = await auth.authenticateOperator(username, password);
      if (!op) {
        res.status(401).json({ detail: "Invalid username or password" });
        return;
      }
      const token = auth.issueSession(op);
      res.json({
        ok: true,
        token,
        expires_in: auth.SESSION_TTL_SEC,
        operator: { id: op.id, username: op.username },
      });
    } catch (err) {
      next(err);
    }
  });

  app.get("/admin/auth/me", (req, res, next) => {
    try {
      const kind = requireAdminOrThrow(req);
      const headers = adminHeaders(req);
      let session = "";
      const authz = headers.authorization || "";
      if (authz.toLowerCase().startsWith("bearer ")) session = authz.slice(7).trim();
      else if (headers.adminToken && headers.adminToken.includes(".")) session = headers.adminToken;
      const payload = session ? auth.parseSession(session) : null;
      res.json({
        ok: true,
        operator: kind.kind === "operator" ? kind.payload : payload,
        machine_token: kind.kind === "machine",
      });
    } catch (err) {
      next(err);
    }
  });

  app.get("/admin/users", requireAdminMw, async (_req, res, next) => {
    try {
      const users = await db.listUsersAdmin();
      res.json({ ok: true, count: users.length, users });
    } catch (err) {
      next(err);
    }
  });

  app.get("/admin/users/:telegramId", requireAdminMw, async (req, res, next) => {
    try {
      const telegramId = Number(req.params.telegramId);
      const user = await db.getUser(telegramId);
      if (!user) {
        res.status(404).json({ detail: "User not found" });
        return;
      }
      const portal = await db.getCustomerAccount(telegramId).catch(() => null);
      const orders = await db
        .getClient()
        .from("web_orders")
        .select(
          "public_id,plan_label,expected_amount_usdt,status,submitted_at,paid_at,created_at,channels,full_name"
        )
        .eq("telegram_id", String(telegramId))
        .order("created_at", { ascending: false })
        .limit(20);
      res.json({
        ok: true,
        user,
        portal: portal
          ? { username: portal.username, password: portal.password }
          : null,
        orders: orders.data || [],
      });
    } catch (err) {
      next(err);
    }
  });

  app.get("/admin/channels", requireAdminMw, async (_req, res, next) => {
    try {
      const channels = await db.listAllChannels();
      res.json({ ok: true, count: channels.length, channels });
    } catch (err) {
      next(err);
    }
  });

  app.get("/admin/overview", requireAdminMw, async (_req, res, next) => {
    try {
      const [overview, pending_payments, pending_orders, settings] = await Promise.all([
        db.adminOverviewStats(),
        db.listPendingPayments(),
        db.listSubmittedWebOrders().catch(() => []),
        db.getAppSettings(true).catch(() => null),
      ]);
      const audience = await buildAudienceCoverage(overview.channels, { live: true }).catch((err: any) => ({
        ok: false,
        error: err?.message || "audience failed",
        ledger: {
          people_rows: 0,
          people_active: 0,
          people_left: 0,
          people_bot_started: 0,
          chats_tracked: 0,
        },
        channels: [],
      }));
      let tracker: any = null;
      try {
        const [channels, ledger] = await Promise.all([
          trackerStore.listTrackerChannels(),
          trackerStore.trackerLedgerStats(),
        ]);
        const today = new Date().toISOString().slice(0, 10);
        const yest = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
        const withDaily = await Promise.all(
          channels.map(async (ch: any) => {
            const daily = await trackerStore.listTrackerDailyAdds(Number(ch.chat_id), 7);
            const todayAdded = daily.find((d) => d.day === today)?.added || 0;
            const yesterdayAdded = daily.find((d) => d.day === yest)?.added || 0;
            return { ...ch, today_added: todayAdded, yesterday_added: yesterdayAdded, daily_adds: daily };
          })
        );
        tracker = { ok: true, poller: trackerStatus, ledger, channels: withDaily };
      } catch (err: any) {
        tracker = { ok: false, error: err?.message || "tracker unavailable", channels: [] };
      }
      const snap = getBotSnapshot();
      res.json({
        ok: true,
        bot: { id: snap.id, username: snap.username, name: snap.name },
        poller: pollStatus,
        settings: settings
          ? { tip_ttl_hours: settings.tip_ttl_hours }
          : { tip_ttl_hours: 24 },
        portal_base_url: portalBaseUrl(),
        ai: {
          enabled: Boolean(pollStatus.ai_enabled),
          model: pollStatus.ai_model || null,
          rag: Boolean(pollStatus.ai_rag),
          moderation: Boolean(pollStatus.ai_moderation),
          policy_index: pollStatus.ai_policy_index || null,
          rewrites: Number(pollStatus.ai_rewrites || 0),
          sanitized: Number(pollStatus.ai_sanitized || 0),
          scrubbed: Number(pollStatus.ai_scrubbed || 0),
          skipped: Number(pollStatus.ai_skipped || 0),
          errors: Number(pollStatus.ai_errors || 0),
          rag_hits: Number(pollStatus.ai_rag_hits || 0),
        },
        stats: {
          ...overview.stats,
          pending_orders: pending_orders.length,
          audience_active: audience.ledger.people_active,
          audience_left: audience.ledger.people_left ?? 0,
          audience_rows: audience.ledger.people_rows,
        },
        users: overview.users,
        channels: overview.channels,
        audience,
        tracker,
        pending_payments,
        pending_orders,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get("/admin/audience", requireAdminMw, async (_req, res, next) => {
    try {
      const channels = await db.listAllChannels();
      const audience = await buildAudienceCoverage(channels);
      res.json({ ok: true, ...audience });
    } catch (err) {
      next(err);
    }
  });

  app.get("/admin/audience/:chatId", requireAdminMw, async (req, res, next) => {
    try {
      const chatId = Number(req.params.chatId);
      if (!Number.isFinite(chatId)) {
        res.status(400).json({ detail: "Invalid chat id" });
        return;
      }
      const channel = await db.getChannelByChatId(chatId);
      let daily_adds: { day: string; added: number }[] = [];
      let counts = { active: 0, left: 0, total: 0, bot_started: 0 };
      try {
        // Exact DB totals + per-day first-seen counts (no individual member list)
        [counts, daily_adds] = await Promise.all([
          db.countAudienceForChat(chatId),
          db.listAudienceDailyAdds(chatId, 120),
        ]);
      } catch (err: any) {
        res.status(503).json({
          detail: err?.message || "audience_members missing — run supabase/audience_members.sql",
        });
        return;
      }
      try {
        await db.syncAudienceFromTracker(chatId);
        [counts, daily_adds] = await Promise.all([
          db.countAudienceForChat(chatId),
          db.listAudienceDailyAdds(chatId, 120),
        ]);
      } catch {
        /* keep first counts */
      }
      let tracker_daily: { day: string; added: number }[] = [];
      let tracker_stats: { total: number; present: number; left: number } | null = null;
      try {
        [tracker_stats, tracker_daily] = await Promise.all([
          trackerStore.countTrackerForChat(chatId),
          trackerStore.listTrackerDailyAdds(chatId, 120),
        ]);
        daily_adds = mergeDailyAdds(daily_adds, tracker_daily);
      } catch {
        tracker_stats = null;
      }
      const live = await liveMemberCount(chatId);
      const telegram_count = live.count;
      const telegram_error = live.error;
      res.json({
        ok: true,
        chat_id: chatId,
        channel: channel
          ? {
              chat_id: chatId,
              title: channel.title || null,
              username: channel.username || null,
              status: channel.status || null,
              owner_telegram_id: channel.telegram_id ?? null,
              owner_username: channel.owner_username || null,
              plan_status: channel.plan_status || null,
              selected_plan: channel.selected_plan || null,
            }
          : {
              chat_id: chatId,
              title: null,
              username: null,
              status: null,
              owner_telegram_id: null,
              owner_username: null,
              plan_status: null,
              selected_plan: null,
            },
        stats: {
          telegram_count,
          telegram_error,
          telegram_count_source: live.source,
          protection_bot_in_channel: live.source === "protection",
          stored_present: counts.active,
          stored_left: counts.left,
          stored_total: counts.total,
          bot_started: counts.bot_started,
          tracker_stored: tracker_stats?.total ?? 0,
          tracker_present: tracker_stats?.present ?? 0,
          coverage_pct:
            telegram_count && telegram_count > 0
              ? Math.min(100, Math.round((counts.active / telegram_count) * 100))
              : counts.active > 0
                ? 100
                : 0,
        },
        daily_adds,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get("/admin/tracker", requireAdminMw, async (_req, res, next) => {
    try {
      const [channels, ledger] = await Promise.all([
        trackerStore.listTrackerChannels(),
        trackerStore.trackerLedgerStats(),
      ]);
      const token = trackerBotToken();
      const withLive = await Promise.all(
        channels.map(async (ch: any) => {
          let telegram_count: number | null = null;
          let telegram_error: string | null = null;
          let ledger_in_channel = false;
          if (token) {
            try {
              telegram_count = await tg.getChatMemberCount(token, Number(ch.chat_id));
              ledger_in_channel = true;
            } catch (e: any) {
              telegram_error = String(e?.message || e);
            }
          }
          const daily = await trackerStore.listTrackerDailyAdds(Number(ch.chat_id), 7);
          const today = new Date().toISOString().slice(0, 10);
          const yest = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
          return {
            ...ch,
            telegram_count,
            telegram_error,
            ledger_in_channel,
            today_added: daily.find((d) => d.day === today)?.added || 0,
            yesterday_added: daily.find((d) => d.day === yest)?.added || 0,
          };
        })
      );
      res.json({
        ok: true,
        poller: trackerStatus,
        ledger,
        channels: withLive,
      });
    } catch (err: any) {
      res.status(503).json({
        detail: err?.message || "tracker tables missing — run supabase/tracker.sql",
      });
    }
  });

  app.get("/admin/tracker/:chatId", requireAdminMw, async (req, res, next) => {
    try {
      const chatId = Number(req.params.chatId);
      if (!Number.isFinite(chatId)) {
        res.status(400).json({ detail: "Invalid chat id" });
        return;
      }
      const [channel, counts, daily_adds, members] = await Promise.all([
        trackerStore.getTrackerChannel(chatId),
        trackerStore.countTrackerForChat(chatId),
        trackerStore.listTrackerDailyAdds(chatId, 120),
        trackerStore.listTrackerMembers(chatId, 80),
      ]);
      let telegram_count: number | null = null;
      let telegram_error: string | null = null;
      let ledger_in_channel = false;
      const token = trackerBotToken();
      if (token) {
        try {
          telegram_count = await tg.getChatMemberCount(token, chatId);
          ledger_in_channel = true;
        } catch (e: any) {
          telegram_error = String(e?.message || e);
        }
      }
      res.json({
        ok: true,
        chat_id: chatId,
        channel,
        stats: {
          telegram_count,
          telegram_error,
          ledger_in_channel,
          stored_present: counts.present,
          stored_left: counts.left,
          stored_total: counts.total,
          coverage_pct:
            telegram_count && telegram_count > 0
              ? Math.min(100, Math.round((counts.present / telegram_count) * 1000) / 10)
              : 0,
        },
        daily_adds,
        members,
      });
    } catch (err: any) {
      res.status(503).json({
        detail: err?.message || "tracker tables missing — run supabase/tracker.sql",
      });
    }
  });

  /** Demo: paste a draft → see cleaned before/after (does not post to Telegram). */
  app.post("/admin/ai/preview", requireAdminMw, async (req, res, next) => {
    try {
      const draft = String(req.body?.draft || "").trim();
      if (!draft) {
        res.status(400).json({ detail: "draft required" });
        return;
      }
      const { previewRewrite } = await import("./ai.js");
      const result = await previewRewrite(draft);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get("/admin/payments/pending", requireAdminMw, async (_req, res, next) => {
    try {
      const payments = await db.listPendingPayments();
      res.json({ ok: true, count: payments.length, payments });
    } catch (err) {
      next(err);
    }
  });

  app.get("/admin/settings", requireAdminMw, async (_req, res, next) => {
    try {
      const settings = await db.getAppSettings(true);
      let tips_ok = false;
      let tips_error: string | null = null;
      try {
        const { error } = await db.getClient().from("channel_tips").select("chat_id").limit(1);
        if (error) tips_error = error.message;
        else tips_ok = true;
      } catch (e: any) {
        tips_error = String(e?.message || e);
      }
      res.json({
        ok: true,
        settings,
        foundation: { channel_tips_ok: tips_ok, channel_tips_error: tips_error },
      });
    } catch (err) {
      next(err);
    }
  });

  app.put("/admin/settings", requireAdminMw, async (req, res, next) => {
    try {
      const body = req.body || {};
      const patch: Parameters<typeof db.upsertAppSettings>[0] = {};
      if (body.tip_teaser != null) patch.tip_teaser = String(body.tip_teaser);
      if (body.tip_button_prefix != null) patch.tip_button_prefix = String(body.tip_button_prefix);
      if (body.tip_button_fallback != null) {
        patch.tip_button_fallback = String(body.tip_button_fallback);
      }
      if (body.tip_ttl_hours != null) patch.tip_ttl_hours = Number(body.tip_ttl_hours);
      if (body.tip_auto_label != null) patch.tip_auto_label = Boolean(body.tip_auto_label);
      if (body.feature_ephemeral != null) {
        patch.feature_ephemeral = Boolean(body.feature_ephemeral);
      }
      if (body.feature_ai_rewrite != null) {
        patch.feature_ai_rewrite = Boolean(body.feature_ai_rewrite);
      }
      const settings = await db.upsertAppSettings(patch);
      res.json({ ok: true, settings });
    } catch (err) {
      next(err);
    }
  });

  app.post("/admin/users/:telegramId/block", requireAdminMw, async (req, res, next) => {
    try {
      const telegramId = Number(req.params.telegramId);
      if (!Number.isFinite(telegramId) || telegramId <= 0) {
        res.status(400).json({ detail: "Invalid telegram_id" });
        return;
      }
      const blocked = req.body?.blocked !== false && req.body?.blocked !== "false";
      const user = await db.setUserBlocked(telegramId, Boolean(blocked));
      await session.refresh(telegramId).catch(() => undefined);
      invalidateVerifiedCache();
      res.json({ ok: true, blocked: Boolean(blocked), user });
    } catch (err) {
      next(err);
    }
  });

  app.post("/admin/users/:telegramId/mark-paid", requireAdminMw, async (req, res, next) => {
    try {
      let telegramId = Number(req.params.telegramId);
      const orderId = String(req.body?.order_id || req.body?.orderId || "").trim();
      let user = Number.isFinite(telegramId) ? await db.getUser(telegramId) : null;
      if (orderId) {
        const order = await db.getWebOrder(orderId);
        if (!order) {
          res.status(404).json({ detail: "Order not found" });
          return;
        }
        const resolved = await resolveTelegramChat(botToken(), order.telegram_id);
        telegramId = resolved.id;
        await db.syncUserFromWebOrder(order, {
          telegramId: resolved.id,
          username: resolved.username,
        });
        await db.setWebOrderTelegramId(orderId, resolved.id);
        await db.markWebOrderPaid(orderId, req.body?.tx_id || null);
        user = await db.getUser(telegramId);
      }
      if (!user) {
        res.status(404).json({ detail: "User not found" });
        return;
      }
      if (!user.selected_plan) {
        res.status(400).json({ detail: "User has no selected plan" });
        return;
      }
      const sub = await db.markSubscriptionPaid(telegramId);
      let creds: {
        username: string;
        password: string;
        portalUrl: string;
        returning?: boolean;
      } | null = null;
      try {
        const issued = await db.issueCustomerCredentials(telegramId, user.username);
        creds = {
          username: issued.username,
          password: issued.password,
          portalUrl: portalBaseUrl(),
          returning: issued.returning,
        };
      } catch (credErr: any) {
        console.warn("issueCustomerCredentials failed", credErr?.message || credErr);
      }
      invalidateVerifiedCache();
      void session.refresh(telegramId).catch(() => undefined);
      void botFlow
        .notifyPaymentApproved(botToken(), telegramId, getBotUsername(), creds || undefined)
        .catch((notifyErr: any) =>
          console.warn("notifyPaymentApproved failed", notifyErr?.message || notifyErr)
        );
      res.json({
        ok: true,
        subscription: sub,
        user: { telegram_id: telegramId, plan_status: "active" },
        portal: creds
          ? {
              username: creds.username,
              portal_url: creds.portalUrl,
              password_sent: true,
              returning: Boolean(creds.returning),
            }
          : null,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get("/admin/orders/pending", requireAdminMw, async (_req, res, next) => {
    try {
      const orders = await db.listSubmittedWebOrders();
      res.json({ ok: true, count: orders.length, orders });
    } catch (err) {
      next(err);
    }
  });

  app.post("/admin/orders/:publicId/decline", requireAdminMw, async (req, res, next) => {
    try {
      const publicId = String(req.params.publicId || "").trim();
      const order = await db.getWebOrder(publicId);
      if (!order) {
        res.status(404).json({ detail: "Order not found" });
        return;
      }
      if (order.status === "paid") {
        res.status(409).json({ detail: "Order already paid" });
        return;
      }
      if (order.status === "cancelled") {
        res.json({ ok: true, already: true, order });
        return;
      }
      if (order.status !== "submitted" && order.status !== "awaiting_payment") {
        res.status(409).json({ detail: `Order status is ${order.status}` });
        return;
      }
      const reason = String(req.body?.reason || "Payment not received").trim();
      const updated = await db.markWebOrderDeclined(publicId, reason);

      // Respond first — Telegram DM in background
      res.json({ ok: true, order: updated || { public_id: publicId, status: "cancelled" } });
      void (async () => {
        try {
          const resolved = await resolveTelegramChat(botToken(), order.telegram_id);
          await botFlow.notifyPaymentDeclined(
            botToken(),
            resolved.id,
            order.full_name || resolved.username
          );
        } catch (notifyErr: any) {
          console.warn("notifyPaymentDeclined failed", notifyErr?.message || notifyErr);
        }
      })();
    } catch (err) {
      next(err);
    }
  });

  app.post("/admin/orders/:publicId/approve", requireAdminMw, async (req, res, next) => {
    try {
      const publicId = String(req.params.publicId || "").trim();
      const order = await db.getWebOrder(publicId);
      if (!order) {
        res.status(404).json({ detail: "Order not found" });
        return;
      }
      if (order.status === "paid") {
        res.json({ ok: true, already: true, order });
        return;
      }
      if (order.status !== "submitted" && order.status !== "awaiting_payment") {
        res.status(409).json({ detail: `Order status is ${order.status}` });
        return;
      }
      const resolved = await resolveTelegramChat(botToken(), order.telegram_id);
      await db.syncUserFromWebOrder(order, {
        telegramId: resolved.id,
        username: resolved.username,
      });
      await db.setWebOrderTelegramId(publicId, resolved.id);
      await db.markWebOrderPaid(publicId, req.body?.tx_id || null);
      const telegramId = resolved.id;
      const sub = await db.markSubscriptionPaid(telegramId);
      let creds: {
        username: string;
        password: string;
        portalUrl: string;
        returning?: boolean;
      } | null = null;
      try {
        const issued = await db.issueCustomerCredentials(
          telegramId,
          resolved.username || order.full_name
        );
        creds = {
          username: issued.username,
          password: issued.password,
          portalUrl: portalBaseUrl(),
          returning: issued.returning,
        };
      } catch (credErr: any) {
        console.warn("issueCustomerCredentials failed", credErr?.message || credErr);
      }
      invalidateVerifiedCache();
      // Respond immediately — DM + session refresh in background (keeps Approve snappy)
      void session.refresh(telegramId).catch(() => undefined);
      void botFlow
        .notifyPaymentApproved(botToken(), telegramId, getBotUsername(), creds || undefined)
        .catch((notifyErr: any) =>
          console.warn("notifyPaymentApproved failed", notifyErr?.message || notifyErr)
        );
      res.json({
        ok: true,
        order: { public_id: publicId, status: "paid" },
        subscription: sub,
        portal: creds
          ? {
              username: creds.username,
              portal_url: creds.portalUrl,
              password_sent: true,
              returning: Boolean(creds.returning),
            }
          : null,
      });
    } catch (err) {
      next(err);
    }
  });

  // Portal channel flow (server-to-server from portal app)
  app.post("/portal/users/:telegramId/channels/add", requireAdminMw, async (req, res, next) => {
    try {
      const telegramId = Number(req.params.telegramId);
      if (!Number.isFinite(telegramId) || telegramId <= 0) {
        res.status(400).json({ detail: "Invalid telegram_id" });
        return;
      }
      const user = await db.getUser(telegramId);
      if (!user) {
        res.status(404).json({ detail: "User not found" });
        return;
      }
      const asPrivate = Boolean(req.body?.private) || !String(req.body?.channel || "").trim();
      const label = String(req.body?.label || "").trim() || null;
      let added: string;
      if (asPrivate) {
        const row = await db.addPrivateChannelSlot(telegramId, label);
        added = String(row?.username || "");
      } else {
        const username = parseChannelUsername(req.body?.channel || req.body?.username);
        if (!username) {
          res.status(400).json({
            detail: "For private channels leave the link empty. Public optional: @name or t.me/name",
          });
          return;
        }
        await db.addChannel(telegramId, username);
        added = username;
      }
      await session.refresh(telegramId);
      invalidateVerifiedCache();
      res.json({
        ok: true,
        user: await db.getUser(telegramId),
        channels: await db.listChannels(telegramId),
        added,
        private: asPrivate,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post("/portal/users/:telegramId/channels/verify", requireAdminMw, async (req, res, next) => {
    try {
      const telegramId = Number(req.params.telegramId);
      if (!Number.isFinite(telegramId) || telegramId <= 0) {
        res.status(400).json({ detail: "Invalid telegram_id" });
        return;
      }
      const rawPrefer = String(req.body?.channel || req.body?.username || "").trim();
      const username =
        parseChannelUsername(rawPrefer) ||
        (/^private_[a-z0-9]+$/i.test(rawPrefer) ? rawPrefer.toLowerCase() : null);
      const ok = await botFlow.verifyLatestChannel(botToken(), telegramId, getBotUsername(), {
        preferUsername: username,
      });
      await session.refresh(telegramId);
      invalidateVerifiedCache();
      res.json({
        ok,
        user: await db.getUser(telegramId),
        channels: await db.listChannels(telegramId),
      });
    } catch (err) {
      next(err);
    }
  });

  /** Confirm a channel the bot already detected (my_chat_member). */
  app.post("/portal/users/:telegramId/channels/confirm", requireAdminMw, async (req, res, next) => {
    try {
      const telegramId = Number(req.params.telegramId);
      if (!Number.isFinite(telegramId) || telegramId <= 0) {
        res.status(400).json({ detail: "Invalid telegram_id" });
        return;
      }
      const chatId = Number(req.body?.chat_id);
      if (!Number.isFinite(chatId) || chatId === 0) {
        res.status(400).json({ detail: "chat_id required" });
        return;
      }
      const updated = await session.confirmChannelDetected(telegramId, chatId);
      invalidateVerifiedCache();
      res.json({
        ok: true,
        channel: updated,
        user: await db.getUser(telegramId),
        channels: await db.listChannels(telegramId),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post("/admin/channels/:chatId/pause", requireAdminMw, async (req, res, next) => {
    try {
      const chatId = Number(req.params.chatId);
      const updated = await db.setChannelPaused(chatId, true);
      if (!updated) {
        res.status(404).json({ detail: "Channel not found" });
        return;
      }
      if (updated.telegram_id) await session.refresh(Number(updated.telegram_id));
      invalidateVerifiedCache();
      res.json({ ok: true, channel: updated, paused: true });
    } catch (err) {
      next(err);
    }
  });

  app.post("/admin/channels/:chatId/resume", requireAdminMw, async (req, res, next) => {
    try {
      const chatId = Number(req.params.chatId);
      const updated = await db.setChannelPaused(chatId, false);
      if (!updated) {
        res.status(404).json({ detail: "Channel not found" });
        return;
      }
      if (updated.telegram_id) await session.refresh(Number(updated.telegram_id));
      invalidateVerifiedCache();
      res.json({ ok: true, channel: updated, paused: false });
    } catch (err) {
      next(err);
    }
  });

  app.delete("/admin/channels/:chatId", requireAdminMw, async (req, res, next) => {
    try {
      const chatId = Number(req.params.chatId);
      const revoked = await db.revokeChannel(chatId);
      if (revoked?.telegram_id) await session.refresh(Number(revoked.telegram_id));
      let left = false;
      let leave_error: string | null = null;
      try {
        await tg.leaveChat(botToken(), chatId);
        left = true;
      } catch (exc: any) {
        leave_error = String(exc?.message || exc);
      }
      invalidateVerifiedCache();
      res.json({ ok: true, revoked, left, leave_error });
    } catch (err) {
      next(err);
    }
  });

  app.post("/admin/channels/:chatId/leave", requireAdminMw, async (req, res, next) => {
    try {
      const chatId = Number(req.params.chatId);
      await tg.leaveChat(botToken(), chatId);
      res.json({ ok: true, left: true, chat_id: chatId });
    } catch (err: any) {
      err.status = 502;
      next(err);
    }
  });

  /** Public liveness only — no poller / channel / AI details. */
  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  /** Detailed status — admin token required. */
  app.get("/admin/health", requireAdminMw, (_req, res) => {
    res.json({
      ok: true,
      poller: pollStatus,
      bot: getBotSnapshot(),
      tracker: trackerStatus,
    });
  });

  app.get("/bot", requireAdminMw, async (req, res, next) => {
    try {
      const refresh = String(req.query.refresh || "") === "1";
      let snap = getBotSnapshot();
      if (refresh || snap.id == null) {
        const me = await tg.getMe(botToken());
        snap = {
          id: Number(me.id),
          username: me.username || snap.username,
          name: me.first_name || snap.name,
        };
      }
      res.json({
        ok: true,
        bot: { id: snap.id, username: snap.username, name: snap.name },
        supabase_verified_channels_count: Number(pollStatus.verified_channels ?? 0),
        poller: pollStatus,
      });
    } catch (err: any) {
      err.status = err.status || 502;
      next(err);
    }
  });

  app.post("/post", requireAdminMw, async (req, res, next) => {
    try {
      const text = String(req.body?.text || "").trim();
      if (!text) {
        res.status(400).json({ detail: "text required" });
        return;
      }
      const chatId = await resolvePostChannel(req.body?.channel);
      const msg = await tg.sendMessage(botToken(), chatId, text);
      res.json({ ok: true, channel: chatId, message_id: msg.message_id });
    } catch (err) {
      next(err);
    }
  });

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = Number(err?.status || err?.statusCode || 500);
    res.status(status).json({ detail: err?.message || "Internal error" });
  });

  return app;
}

export async function startServer(port: number) {
  await db.initDb();
  await startTelegram();
  await startTracker();
  db.syncAudienceFromTracker()
    .then((r) => console.log(`Audience sync from tracker: scanned=${r.scanned} inserted=${r.inserted} updated=${r.updated}`))
    .catch((err) => console.warn("Audience sync from tracker failed", err?.message || err));
  const app = createApp();
  const server = app.listen(port, "127.0.0.1", () => {
    console.log(`Ind Protection API on http://127.0.0.1:${port}`);
    console.log(`Mode: ${pollStatus.mode} · bot @${getBotUsername()}`);
    if (trackerStatus.enabled) {
      console.log(`Join tracker: @${trackerStatus.username || "starting"}`);
    }
  });
  const shutdown = () => {
    stopTelegram();
    stopTracker();
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  return server;
}
