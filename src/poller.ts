import { botToken, echoEnabled, echoMarker, env, telegramMode } from "./config.js";
import * as botFlow from "./botFlow.js";
import * as db from "./db.js";
import { PLAN_SYNC_MS } from "./plan.js";
import { warmPaymentQr } from "./paymentQr.js";
import {
  getBotId,
  getBotSnapshot,
  getBotUsername,
  setBotIdentity,
} from "./runtime.js";
import {
  buildTipTeaserHtml,
  forgetTip,
  storeTipPayload,
  tipRevealKeyboard,
  type TipAlbumItem,
} from "./tipReveal.js";
import { loadTipStickerFileIds, resolveTipStickerFileId } from "./tipStickers.js";
import * as tg from "./tg.js";

export { getBotId, getBotSnapshot, getBotUsername };

/** Tip channel-message delete cadence — light indexed batch, not every update. */
export const TIP_SWEEP_MS = (() => {
  const raw = Number(String(process.env.TIP_SWEEP_MS || "").trim());
  if (Number.isFinite(raw) && raw >= 5_000) return Math.floor(raw);
  return 30 * 60 * 1000;
})();
const TIP_SWEEP_BATCH = 40;
const TIP_SWEEP_MAX_BATCHES = 3;

export const pollStatus: Record<string, unknown> = {
  running: false,
  mode: "polling",
  last_error: null,
  updates_seen: 0,
  echoed: 0,
  deleted: 0,
  ignored_clean: 0,
  ignored_media: 0,
  echo_enabled: true,
  allowed_joins: 0,
  left_unauthorized: 0,
  audience_joins: 0,
  audience_leaves: 0,
  tips_swept: 0,
  last_tip_sweep: null,
};

let pollAbort: AbortController | null = null;
let tipSweepTimer: ReturnType<typeof setInterval> | null = null;

/** Skip our own clones — copyMessage posts often lack from.is_bot and would loop. */
const cloneSkipUntil = new Map<string, number>();
const CLONE_SKIP_MS = 120_000;

function cloneSkipKey(chatId: number, messageId: number) {
  return `${chatId}:${messageId}`;
}

function rememberCloneSkip(chatId: number, messageId: number) {
  if (!Number.isFinite(chatId) || !Number.isFinite(messageId)) return;
  cloneSkipUntil.set(cloneSkipKey(chatId, messageId), Date.now() + CLONE_SKIP_MS);
  if (cloneSkipUntil.size > 4000) {
    const now = Date.now();
    for (const [k, until] of cloneSkipUntil) {
      if (until <= now) cloneSkipUntil.delete(k);
    }
  }
}

function isCloneSkip(chatId: number, messageId: number): boolean {
  const k = cloneSkipKey(chatId, messageId);
  const until = cloneSkipUntil.get(k);
  if (until == null) return false;
  if (Date.now() > until) {
    cloneSkipUntil.delete(k);
    return false;
  }
  return true;
}

/**
 * Tip-wrap text + media (voice / GIF / photo / video / albums) → scenario sticker + Open.
 * Human stickers left alone (not re-wrapped).
 */
function shouldConsider(item: any, id: number, verifiedIds: Set<number>): string | true {
  if (!echoEnabled()) return "echo_disabled";
  if (item.chat_type !== "channel") return "not_channel";
  if (item.chat_id == null || !verifiedIds.has(Number(item.chat_id))) {
    return `not_verified chat=${item.chat_id}`;
  }
  if (item.is_edit) return "edit";
  if (isCloneSkip(Number(item.chat_id), Number(item.message_id))) return "clone_skip";
  if (item.from_is_bot || item.from_id === id || item.via_bot_id === id) return "from_bot";

  // Albums → tip-wrap after debounce
  if (item.media_group_id) return true;

  // Keep human sticker posts as-is
  if (item.is_sticker) return "leave_sticker";

  const text = (item.text || "").trim();
  const hasMedia =
    item.has_photo ||
    item.has_video ||
    item.is_voice ||
    item.is_video_note ||
    item.is_animation;
  if (!text && !hasMedia) return "empty";
  if (echoMarker() && text.includes(echoMarker())) return "own_stamp";
  if (item.message_id == null) return "empty";
  return true;
}

type EchoBuild =
  | {
      post: string;
      scenarioHint: string;
      photoFileId: string | null;
      videoFileId: string | null;
      voiceFileId: string | null;
      videoNoteFileId: string | null;
      animationFileId: string | null;
      entities: any[] | null;
    }
  | { skip: true; reason: string };

/** Exact admin tip payload for ephemeral reveal — no rewrite. */
function buildEchoPayload(item: any): EchoBuild {
  const raw = item.text || "";
  const photoFileId = item.photo_file_id ? String(item.photo_file_id) : null;
  const videoFileId = item.video_file_id ? String(item.video_file_id) : null;
  const voiceFileId = item.voice_file_id ? String(item.voice_file_id) : null;
  const videoNoteFileId = item.video_note_file_id ? String(item.video_note_file_id) : null;
  const animationFileId = item.animation_file_id ? String(item.animation_file_id) : null;
  const hasMedia = Boolean(
    photoFileId || videoFileId || voiceFileId || videoNoteFileId || animationFileId
  );
  if (!String(raw).trim() && !hasMedia) return { skip: true, reason: "empty" };
  pollStatus.passthrough = Number(pollStatus.passthrough || 0) + 1;
  const entities = Array.isArray(item.entities) && item.entities.length ? item.entities : null;
  let scenarioHint = raw;
  if (!String(raw).trim()) {
    if (voiceFileId || videoNoteFileId) scenarioHint = "voice note";
    else if (animationFileId) scenarioHint = "gif update";
    else if (videoFileId) scenarioHint = "video tip";
    else if (photoFileId) scenarioHint = "photo tip";
  }
  return {
    post: raw,
    scenarioHint,
    photoFileId,
    videoFileId,
    voiceFileId,
    videoNoteFileId,
    animationFileId,
    entities,
  };
}

/** Debounce album parts until Telegram finishes sending the media group. */
const ALBUM_WAIT_MS = 900;
type AlbumPart = {
  message_id: number;
  photo_file_id?: string | null;
  video_file_id?: string | null;
  caption?: string;
  entities?: any[] | null;
};
type AlbumBuf = {
  chatId: number;
  parts: Map<number, AlbumPart>;
  timer: ReturnType<typeof setTimeout>;
  token: string;
};
const albumBuffers = new Map<string, AlbumBuf>();

function albumKey(chatId: number, groupId: string) {
  return `${chatId}:${groupId}`;
}

async function flushAlbum(key: string) {
  const buf = albumBuffers.get(key);
  if (!buf) return;
  albumBuffers.delete(key);
  clearTimeout(buf.timer);
  const parts = [...buf.parts.values()].sort((a, b) => a.message_id - b.message_id);
  const ids = parts.map((p) => p.message_id);
  if (!ids.length) return;
  for (const mid of ids) rememberCloneSkip(buf.chatId, mid);
  const t0 = Date.now();

  const album: TipAlbumItem[] = [];
  const captions: string[] = [];
  for (const p of parts) {
    if (p.photo_file_id) {
      album.push({ type: "photo", fileId: p.photo_file_id, caption: p.caption || undefined });
    } else if (p.video_file_id) {
      album.push({ type: "video", fileId: p.video_file_id, caption: p.caption || undefined });
    }
    if (p.caption?.trim()) captions.push(p.caption.trim());
  }
  if (!album.length) {
    pollStatus.last_error = "album tip wrap: no media file ids";
    pollStatus.last_echo_ms = Date.now() - t0;
    return;
  }

  const post = captions.join("\n\n");
  const scenarioHint = post || "album tip";
  const labelSrc = post || "album";
  const tipKb = await tipRevealKeyboard(labelSrc, null, buf.chatId);
  const { scenario, fileId } = await resolveTipStickerFileId(buf.token, scenarioHint);
  pollStatus.last_tip_scenario = scenario;

  let sent: any;
  try {
    if (fileId) {
      sent = await tg.sendSticker(buf.token, buf.chatId, fileId, {
        protect_content: true,
        reply_markup: tipKb,
      });
      pollStatus.tip_stickers = Number(pollStatus.tip_stickers || 0) + 1;
    } else {
      const teaser = await buildTipTeaserHtml(post, buf.chatId);
      sent = await tg.sendMessage(buf.token, buf.chatId, teaser, {
        parse_mode: "HTML",
        protect_content: true,
        reply_markup: tipKb,
      });
    }
  } catch (err: any) {
    pollStatus.last_error = `album tip wrap: ${err?.message || err}`;
    console.warn("album tip wrap failed", key, err?.message || err);
    pollStatus.last_echo_ms = Date.now() - t0;
    return;
  }

  const mid = Number(sent?.message_id || 0);
  if (mid) {
    rememberCloneSkip(buf.chatId, mid);
    await storeTipPayload(buf.chatId, mid, {
      text: post,
      album,
      photoFileId: album.find((a) => a.type === "photo")?.fileId || null,
      videoFileId: album.find((a) => a.type === "video")?.fileId || null,
      entities: parts.find((p) => p.entities?.length)?.entities || null,
    });
    try {
      await tg.editMessageReplyMarkup(
        buf.token,
        buf.chatId,
        mid,
        await tipRevealKeyboard(labelSrc, mid, buf.chatId)
      );
    } catch (editErr: any) {
      console.warn("album tip keyboard mid-bind failed", editErr?.message || editErr);
    }
  }

  try {
    await tg.deleteMessages(buf.token, buf.chatId, ids);
    pollStatus.deleted = Number(pollStatus.deleted || 0) + ids.length;
  } catch {
    for (const id of ids) {
      try {
        await tg.deleteMessage(buf.token, buf.chatId, id);
        pollStatus.deleted = Number(pollStatus.deleted || 0) + 1;
      } catch {
        /* already gone */
      }
    }
  }
  pollStatus.echoed = Number(pollStatus.echoed || 0) + 1;
  pollStatus.albums_cloned = Number(pollStatus.albums_cloned || 0) + 1;
  pollStatus.last_echo_ms = Date.now() - t0;
}

function queueAlbumPart(token: string, item: any) {
  const chatId = Number(item.chat_id);
  const groupId = String(item.media_group_id);
  const mid = Number(item.message_id);
  const key = albumKey(chatId, groupId);
  let buf = albumBuffers.get(key);
  if (!buf) {
    buf = {
      chatId,
      parts: new Map(),
      token,
      timer: setTimeout(() => {
        void flushAlbum(key);
      }, ALBUM_WAIT_MS),
    };
    albumBuffers.set(key, buf);
  } else {
    clearTimeout(buf.timer);
    buf.timer = setTimeout(() => {
      void flushAlbum(key);
    }, ALBUM_WAIT_MS);
    buf.token = token;
  }
  buf.parts.set(mid, {
    message_id: mid,
    photo_file_id: item.photo_file_id || null,
    video_file_id: item.video_file_id || null,
    caption: String(item.text || item.caption || ""),
    entities: Array.isArray(item.entities) ? item.entities : null,
  });
}

let verifiedCache: { at: number; ids: Set<number> } | null = null;
const VERIFIED_TTL_MS = PLAN_SYNC_MS;
let slowSyncTimer: ReturnType<typeof setInterval> | null = null;
let lastSlowSyncAt = 0;

export function invalidateVerifiedCache() {
  verifiedCache = null;
}

async function verifiedChannelIds(): Promise<Set<number>> {
  if (verifiedCache && Date.now() - verifiedCache.at < VERIFIED_TTL_MS) {
    return verifiedCache.ids;
  }
  const ids = await db.listVerifiedChannelIds();
  verifiedCache = { at: Date.now(), ids };
  pollStatus.verified_channels = ids.size;
  return ids;
}

export async function runSlowSync(force = false) {
  const now = Date.now();
  if (!force && now - lastSlowSyncAt < PLAN_SYNC_MS) return;
  lastSlowSyncAt = now;
  try {
    const n = await db.sweepExpiredPlans();
    pollStatus.last_expiry_sweep = new Date().toISOString();
    pollStatus.expired_marked = n;
  } catch (err: any) {
    pollStatus.last_error = `expiry sweep: ${err?.message || err}`;
  }
  try {
    verifiedCache = null;
    await verifiedChannelIds();
  } catch (err: any) {
    pollStatus.last_error = `verified refresh: ${err?.message || err}`;
  }
}

/**
 * Every ~30m: delete expired channel teasers + tip rows.
 * Batched (40 × 3 max per tick) so many channels stay cheap.
 */
function tipAlreadyGoneError(err: unknown): boolean {
  const msg = String((err as any)?.message || err || "").toLowerCase();
  return (
    msg.includes("message to delete not found") ||
    msg.includes("message can't be deleted") ||
    msg.includes("message not found") ||
    msg.includes("bad request: message to delete not found")
  );
}

export async function sweepExpiredChannelTips(token?: string) {
  const tok = token || botToken();
  let swept = 0;
  let errors = 0;
  let deferred = 0;
  for (let b = 0; b < TIP_SWEEP_MAX_BATCHES; b++) {
    let rows: Array<{ chat_id: number; message_id: number }> = [];
    try {
      rows = await db.listExpiredTips(TIP_SWEEP_BATCH);
    } catch (err: any) {
      console.warn("tip sweep list failed", err?.message || err);
      break;
    }
    if (!rows.length) break;

    // Group by chat → one deleteMessages call per channel (faster than N deleteMessage).
    const byChat = new Map<number, number[]>();
    for (const row of rows) {
      const list = byChat.get(row.chat_id) || [];
      list.push(row.message_id);
      byChat.set(row.chat_id, list);
    }

    for (const [chatId, ids] of byChat) {
      let batchOk = false;
      try {
        await tg.deleteMessages(tok, chatId, ids);
        batchOk = true;
      } catch (err: any) {
        // Fall back per-message so one bad id doesn't block the rest.
        console.warn(
          "tip sweep batch delete failed — falling back",
          chatId,
          err?.message || err
        );
      }

      for (const messageId of ids) {
        if (!batchOk) {
          try {
            await tg.deleteMessage(tok, chatId, messageId);
          } catch (err: any) {
            if (!tipAlreadyGoneError(err)) {
              deferred += 1;
              errors += 1;
              pollStatus.last_error = `tip sweep delete chat=${chatId} mid=${messageId}: ${err?.message || err}`;
              console.warn(
                "tip sweep delete failed — keeping DB row for retry",
                chatId,
                messageId,
                err?.message || err
              );
              continue;
            }
          }
        }
        try {
          await db.deleteTipRow(chatId, messageId);
          await forgetTip(chatId, messageId);
          swept += 1;
        } catch (err: any) {
          errors += 1;
          console.warn("tip sweep row failed", err?.message || err);
        }
      }
    }
    if (rows.length < TIP_SWEEP_BATCH) break;
  }
  pollStatus.last_tip_sweep = new Date().toISOString();
  if (swept) pollStatus.tips_swept = Number(pollStatus.tips_swept || 0) + swept;
  if (errors) pollStatus.tip_sweep_errors = Number(pollStatus.tip_sweep_errors || 0) + errors;
  if (deferred) pollStatus.tip_sweep_deferred = Number(pollStatus.tip_sweep_deferred || 0) + deferred;
  return { swept, errors, deferred };
}

function startSlowSyncLoop() {
  if (slowSyncTimer) return;
  slowSyncTimer = setInterval(() => {
    void runSlowSync(true);
  }, PLAN_SYNC_MS);
  slowSyncTimer.unref?.();
}

function stopSlowSyncLoop() {
  if (slowSyncTimer) clearInterval(slowSyncTimer);
  slowSyncTimer = null;
}

function startTipSweepLoop() {
  if (tipSweepTimer) return;
  // First pass shortly after boot, then every 30 minutes
  setTimeout(() => {
    void sweepExpiredChannelTips().catch((e) =>
      console.warn("tip sweep", e?.message || e)
    );
  }, 45_000).unref?.();
  tipSweepTimer = setInterval(() => {
    void sweepExpiredChannelTips().catch((e) =>
      console.warn("tip sweep", e?.message || e)
    );
  }, TIP_SWEEP_MS);
  tipSweepTimer.unref?.();
}

function stopTipSweepLoop() {
  if (tipSweepTimer) clearInterval(tipSweepTimer);
  tipSweepTimer = null;
}

/**
 * Public post: scenario sticker + Open tip button (protect_content).
 * Full tip / media payload stored — revealed only after tap (ephemeral).
 */
async function publishClean(
  token: string,
  item: any,
  built: Exclude<EchoBuild, { skip: true }>
) {
  const fullTip = built.post;
  const labelSrc =
    fullTip ||
    (built.voiceFileId || built.videoNoteFileId
      ? "voice"
      : built.animationFileId
        ? "gif"
        : built.videoFileId
          ? "video"
          : built.photoFileId
            ? "photo"
            : "");
  const chatId = Number(item.chat_id);
  const messageId = Number(item.message_id);
  rememberCloneSkip(chatId, messageId);

  const tipKb = await tipRevealKeyboard(labelSrc, null, chatId);
  const { scenario, fileId } = await resolveTipStickerFileId(token, built.scenarioHint);
  pollStatus.last_tip_scenario = scenario;

  let sent: any;
  if (fileId) {
    sent = await tg.sendSticker(token, chatId, fileId, {
      protect_content: true,
      reply_markup: tipKb,
    });
    pollStatus.tip_stickers = Number(pollStatus.tip_stickers || 0) + 1;
  } else {
    const teaser = await buildTipTeaserHtml(fullTip || labelSrc, chatId);
    sent = await tg.sendMessage(token, chatId, teaser, {
      parse_mode: "HTML",
      protect_content: true,
      reply_markup: tipKb,
    });
    pollStatus.last_error = "tip sticker missing — used text teaser fallback";
  }

  const mid = Number(sent?.message_id || 0);
  if (mid) {
    rememberCloneSkip(chatId, mid);
    await storeTipPayload(chatId, mid, {
      text: fullTip,
      photoFileId: built.photoFileId,
      videoFileId: built.videoFileId,
      voiceFileId: built.voiceFileId,
      videoNoteFileId: built.videoNoteFileId,
      animationFileId: built.animationFileId,
      entities: built.entities,
    });
    try {
      await tg.editMessageReplyMarkup(
        token,
        chatId,
        mid,
        await tipRevealKeyboard(labelSrc, mid, chatId)
      );
    } catch (editErr: any) {
      console.warn("tip keyboard mid-bind failed", editErr?.message || editErr);
    }
  }

  try {
    await tg.deleteMessage(token, chatId, messageId);
    pollStatus.deleted = Number(pollStatus.deleted || 0) + 1;
  } catch (delExc: any) {
    pollStatus.last_error = `posted ok, delete failed: ${delExc?.message || delExc}`;
    console.warn("tip delete failed", chatId, messageId, delExc?.message || delExc);
  }
  pollStatus.echoed = Number(pollStatus.echoed || 0) + 1;
}

export async function handleUpdate(token: string, update: any) {
  pollStatus.updates_seen = Number(pollStatus.updates_seen || 0) + 1;
  pollStatus.echo_enabled = echoEnabled();
  const id = getBotId()!;
  const username = getBotUsername();

  if (update.callback_query) {
    await botFlow.handleCallback(token, update.callback_query, username);
    return;
  }

  if (update.my_chat_member) {
    const result = await botFlow.handleMyChatMember(token, update, id);
    if (result?.action === "allowed") {
      pollStatus.allowed_joins = Number(pollStatus.allowed_joins || 0) + 1;
      verifiedCache = null;
    } else if (result?.action === "left_unauthorized") {
      pollStatus.left_unauthorized = Number(pollStatus.left_unauthorized || 0) + 1;
      if (result.leave_error) pollStatus.last_error = `leave failed: ${result.leave_error}`;
    }
    return;
  }

  if (update.chat_member) {
    const result = await botFlow.handleChatMember(token, update, id);
    if (result?.action === "joined") {
      pollStatus.audience_joins = Number(pollStatus.audience_joins || 0) + 1;
    } else if (result?.action === "left") {
      pollStatus.audience_leaves = Number(pollStatus.audience_leaves || 0) + 1;
    }
    return;
  }

  const msg = update.message;
  if (msg && msg.chat?.type === "private") {
    await botFlow.handlePrivateMessage(token, msg, username);
    return;
  }

  const item = tg.normalizeUpdate(update);
  if (!item) return;

  const verifiedIds = await verifiedChannelIds();
  const consider = shouldConsider(item, id, verifiedIds);
  if (consider !== true) {
    if (item.chat_type === "channel") {
      pollStatus.last_skip = consider;
      console.warn("echo skip", consider, "chat", item.chat_id, "mid", item.message_id);
    }
    return;
  }

  // Media groups: tip-wrap after debounce (scenario sticker + Open)
  if (item.media_group_id) {
    queueAlbumPart(token, item);
    return;
  }

  const t0 = Date.now();
  const built = buildEchoPayload(item);
  if ("skip" in built) {
    pollStatus.last_error = `echo skipped: ${built.reason}`;
    pollStatus.last_echo_ms = Date.now() - t0;
    return;
  }
  try {
    await publishClean(token, item, built);
  } catch (err: any) {
    console.warn("tip wrap failed", err?.message || err);
    pollStatus.last_error = `tip wrap: ${err?.message || err}`;
  }
  pollStatus.last_echo_ms = Date.now() - t0;
}

async function bootBot() {
  await db.initDb();
  const token = botToken();
  const me = await tg.getMe(token);
  setBotIdentity(Number(me.id), me.username || "Tg_Protection_agent", me.first_name || "TG Protection");
  await botFlow.registerBotCommands(token);
  // Master settings (30s cache). Demo keeps AI off unless flag enabled.
  try {
    const settings = await db.getAppSettings(true);
    pollStatus.ai_enabled = Boolean(settings.feature_ai_rewrite);
  } catch {
    pollStatus.ai_enabled = false;
  }
  pollStatus.tip_stickers = 0;
  pollStatus.ai_model = null;
  pollStatus.ai_reasoning = null;
  pollStatus.ai_rag = false;
  pollStatus.ai_moderation = false;
  try {
    const map = await loadTipStickerFileIds(token);
    pollStatus.tip_stickers = Object.keys(map).filter((k) => map[k as keyof typeof map]).length;
  } catch (err: any) {
    pollStatus.last_error = `tip stickers: ${err?.message || err}`;
  }
  try {
    const n = await db.sweepExpiredPlans();
    pollStatus.last_expiry_sweep = new Date().toISOString();
    pollStatus.expired_marked = n;
    lastSlowSyncAt = Date.now();
  } catch {
    /* optional */
  }
  try {
    verifiedCache = null;
    await verifiedChannelIds();
  } catch {
    pollStatus.verified_channels = 0;
  }
  try {
    const pay = await db.getPaymentSettings(true);
    await warmPaymentQr(pay.trc20_address);
  } catch {
    /* optional */
  }
  return token;
}

async function pollLoop(signal: AbortSignal) {
  let offset: number | undefined;
  let token = "";
  pollStatus.running = true;
  pollStatus.mode = "polling";
  pollStatus.last_error = null;

  // Boot must retry — transient "fetch failed" used to leave API up but poller dead
  while (!signal.aborted) {
    try {
      token = await bootBot();
      await tg.deleteWebhook(token, false);
      pollStatus.last_error = null;
      break;
    } catch (exc: any) {
      pollStatus.last_error = `boot: ${exc?.message || exc}`;
      console.warn("poller boot failed, retry in 3s", pollStatus.last_error);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  if (signal.aborted || !token) {
    pollStatus.running = false;
    return;
  }

  while (!signal.aborted) {
    try {
      token = botToken();
      const updates = await tg.getUpdates(token, offset, 25);
      for (const update of updates) {
        offset = Number(update.update_id) + 1;
      }
      // Tip clicks first / parallel — never wait behind channel echo (query timeout)
      const callbacks = updates.filter((u: any) => u.callback_query);
      const rest = updates.filter((u: any) => !u.callback_query);
      await mapPool(callbacks, 8, (u) => handleUpdate(token, u));
      for (const update of rest) {
        await handleUpdate(token, update);
      }
      pollStatus.last_error = null;
    } catch (exc: any) {
      if (signal.aborted) break;
      pollStatus.last_error = String(exc?.message || exc);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  pollStatus.running = false;
}

/** Run async work with a concurrency cap. */
async function mapPool<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  if (!items.length) return;
  const n = Math.max(1, Math.min(limit, items.length));
  let i = 0;
  const workers = Array.from({ length: n }, async () => {
    while (i < items.length) {
      const idx = i++;
      await fn(items[idx]);
    }
  });
  await Promise.all(workers);
}

async function webhookBoot() {
  pollStatus.mode = "webhook";
  pollStatus.running = true;
  pollStatus.last_error = null;
  try {
    const token = await bootBot();
    const url = env("WEBHOOK_URL");
    if (!url.startsWith("https://")) {
      throw new Error("WEBHOOK_URL must be https://… (set domain + SSL first)");
    }
    const secret = env("WEBHOOK_SECRET") || undefined;
    await tg.setWebhook(token, url, secret);
    const info = await tg.getWebhookInfo(token);
    pollStatus.webhook_url = info.url;
    pollStatus.webhook_pending = info.pending_update_count;
  } catch (exc: any) {
    pollStatus.last_error = String(exc?.message || exc);
    pollStatus.running = false;
  }
}

export async function startTelegram() {
  const mode = telegramMode();
  pollStatus.mode = mode;
  startSlowSyncLoop();
  startTipSweepLoop();
  if (mode === "webhook") {
    await webhookBoot();
    return;
  }
  pollAbort = new AbortController();
  void pollLoop(pollAbort.signal);
}

export function stopTelegram() {
  stopSlowSyncLoop();
  stopTipSweepLoop();
  pollAbort?.abort();
  pollAbort = null;
  pollStatus.running = false;
}
