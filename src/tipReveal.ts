/**
 * Contextual tip buttons + tip payload store.
 * Memory + Supabase (multi-channel) + disk fallback for local force-test.
 * Labels/teaser come from app_settings (+ optional channel_profiles override).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as db from "./db.js";
import { entitiesToHtml, type TgEntity } from "./telegramHtml.js";

export type TipAlbumItem = {
  type: "photo" | "video";
  fileId: string;
  caption?: string;
};

export type TipPayload = {
  /** Plain UTF-16 text (same as Telegram message text / caption). */
  text: string;
  /** Original MessageEntity list — exact bold/italic/links/custom emoji on reveal. */
  entities?: TgEntity[] | null;
  /** HTML fallback when entities missing (e.g. loaded from DB). */
  html?: string | null;
  /** Telegram file_id — best temp storage; no Supabase/base64 blob. */
  photoFileId?: string | null;
  videoFileId?: string | null;
  voiceFileId?: string | null;
  videoNoteFileId?: string | null;
  animationFileId?: string | null;
  album?: TipAlbumItem[] | null;
  at: number;
};

const TIP_DB_PREFIX = "tgp1:";
const TIP_DB_PREFIX_V2 = "tgp2:";

const TIP_MAX = 2000;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STORE_PATH = path.join(root, "data", "tip-store.json");

type StoreFile = Record<string, TipPayload>;

/** Hot cache — avoids DB/disk on every tip:view. */
let mem: StoreFile | null = null;

function key(chatId: number, messageId: number) {
  return `${chatId}:${messageId}`;
}

async function tipTtlMs(): Promise<number> {
  const s = await db.getAppSettings();
  return Math.max(1, s.tip_ttl_hours) * 60 * 60 * 1000;
}

function readDisk(): StoreFile {
  try {
    if (!fs.existsSync(STORE_PATH)) return {};
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as StoreFile;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeDisk(store: StoreFile) {
  try {
    fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
    const tmp = `${STORE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store));
    fs.renameSync(tmp, STORE_PATH);
  } catch (err) {
    console.warn("tip disk write failed", (err as any)?.message || err);
  }
}

async function pruneLocal(store: StoreFile): Promise<StoreFile> {
  const ttl = await tipTtlMs();
  const now = Date.now();
  const entries = Object.entries(store).filter(([, v]) => now - (v?.at || 0) < ttl);
  entries.sort((a, b) => (a[1].at || 0) - (b[1].at || 0));
  return Object.fromEntries(entries.slice(Math.max(0, entries.length - TIP_MAX)));
}

async function memGet(chatId: number, messageId: number): Promise<TipPayload | null> {
  if (!mem) mem = await pruneLocal(readDisk());
  const hit = mem[key(chatId, messageId)];
  if (!hit) return null;
  const ttl = await tipTtlMs();
  if (Date.now() - hit.at > ttl) {
    delete mem[key(chatId, messageId)];
    return null;
  }
  return hit;
}

async function memSet(chatId: number, messageId: number, payload: TipPayload) {
  if (!mem) mem = await pruneLocal(readDisk());
  mem[key(chatId, messageId)] = payload;
  mem = await pruneLocal(mem);
  writeDisk(mem);
}

function hasMedia(p: TipPayload): boolean {
  return Boolean(
    p.photoFileId ||
      p.videoFileId ||
      p.voiceFileId ||
      p.videoNoteFileId ||
      p.animationFileId ||
      (Array.isArray(p.album) && p.album.length)
  );
}

function encodeTipForDb(payload: TipPayload): string {
  const entities = Array.isArray(payload.entities) ? payload.entities : [];
  const rich = hasMedia(payload) || entities.length || payload.html;
  if (!rich) return payload.text || "";
  return (
    TIP_DB_PREFIX_V2 +
    JSON.stringify({
      text: payload.text || "",
      entities,
      html: payload.html || (entities.length ? entitiesToHtml(payload.text || "", entities) : null),
      photoFileId: payload.photoFileId || null,
      videoFileId: payload.videoFileId || null,
      voiceFileId: payload.voiceFileId || null,
      videoNoteFileId: payload.videoNoteFileId || null,
      animationFileId: payload.animationFileId || null,
      album: payload.album || null,
    })
  );
}

function decodeTipFromDb(
  raw: string,
  photoFileId?: string | null
): TipPayload {
  const s = String(raw || "");
  const at = Date.now();
  if (s.startsWith(TIP_DB_PREFIX_V2) || s.startsWith(TIP_DB_PREFIX)) {
    try {
      const prefix = s.startsWith(TIP_DB_PREFIX_V2) ? TIP_DB_PREFIX_V2 : TIP_DB_PREFIX;
      const parsed = JSON.parse(s.slice(prefix.length));
      return {
        text: String(parsed?.text || ""),
        entities: Array.isArray(parsed?.entities) ? parsed.entities : null,
        html: typeof parsed?.html === "string" ? parsed.html : null,
        photoFileId: parsed?.photoFileId || photoFileId || null,
        videoFileId: parsed?.videoFileId || null,
        voiceFileId: parsed?.voiceFileId || null,
        videoNoteFileId: parsed?.videoNoteFileId || null,
        animationFileId: parsed?.animationFileId || null,
        album: Array.isArray(parsed?.album) ? parsed.album : null,
        at,
      };
    } catch {
      /* fall through */
    }
  }
  return {
    text: s,
    entities: null,
    html: null,
    photoFileId: photoFileId || null,
    at,
  };
}

export async function storeTipPayload(
  chatId: number,
  messageId: number,
  payloadIn: Omit<TipPayload, "at">
): Promise<void> {
  if (!messageId) return;
  const ents = Array.isArray(payloadIn.entities) && payloadIn.entities.length ? payloadIn.entities : null;
  const text = payloadIn.text || "";
  const payload: TipPayload = {
    ...payloadIn,
    text,
    entities: ents,
    html: payloadIn.html || (ents ? entitiesToHtml(text, ents) : null),
    at: Date.now(),
  };
  if (!text.trim() && !hasMedia(payload)) return;
  await memSet(chatId, messageId, payload);
  try {
    await db.upsertTip(
      chatId,
      messageId,
      encodeTipForDb(payload),
      payload.photoFileId || payload.album?.[0]?.fileId || null
    );
  } catch (err) {
    // Without this row, the 4h channel sweep never sees the wrap → sticker stays forever.
    console.error(
      "tip supabase upsert failed — channel wrap will NOT auto-delete",
      chatId,
      messageId,
      (err as any)?.message || err
    );
  }
}

/** @deprecated prefer storeTipPayload — kept for simple text/photo callers */
export async function storeTip(
  chatId: number,
  messageId: number,
  text: string,
  photoFileId?: string | null,
  entities?: TgEntity[] | null
): Promise<void> {
  await storeTipPayload(chatId, messageId, {
    text,
    photoFileId: photoFileId || null,
    entities: entities || null,
  });
}

/** Drop one tip from RAM/disk after channel message delete. */
export async function forgetTip(chatId: number, messageId: number): Promise<void> {
  if (!mem) mem = await pruneLocal(readDisk());
  const k = key(chatId, messageId);
  if (mem[k]) {
    delete mem[k];
    writeDisk(mem);
  }
}

export async function getTip(chatId: number, messageId: number): Promise<TipPayload | null> {
  const cached = await memGet(chatId, messageId);
  if (cached) return cached;

  try {
    const row = await db.getTipRow(chatId, messageId);
    if (row) {
      const payload = decodeTipFromDb(String(row.tip_text || ""), row.photo_file_id || null);
      payload.at = row.created_at ? new Date(row.created_at).getTime() : Date.now();
      await memSet(chatId, messageId, payload);
      return payload;
    }
  } catch (err) {
    console.warn("tip supabase get failed — trying disk", (err as any)?.message || err);
  }

  const disk = await pruneLocal(readDisk());
  mem = disk;
  const hit = disk[key(chatId, messageId)];
  if (!hit) return null;
  const ttl = await tipTtlMs();
  if (Date.now() - hit.at > ttl) return null;
  return hit;
}

/** callback_data: tip:{messageId} (≤64 bytes). tip:view = legacy / pre-edit. */
export function tipCallbackData(messageId?: number | null): string {
  const mid = Number(messageId || 0);
  if (mid > 0) return `tip:${mid}`;
  return "tip:view";
}

export function parseTipCallbackData(data: string): number | null {
  const m = /^tip:(\d+)$/.exec(String(data || "").trim());
  if (m) return Number(m[1]) || null;
  if (String(data || "").trim() === "tip:view") return null;
  return null;
}

function plainLines(text: string): string[] {
  return text
    .replace(/<[^>]+>/g, "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

export function tipHeadline(text: string): string {
  const lines = plainLines(text);
  return (lines[0] || "Match update").slice(0, 80);
}

export async function buildTipTeaserHtml(
  _fullPostHtml: string,
  chatId?: number | null
): Promise<string> {
  if (chatId) {
    const profile = await db.getChannelTipProfile(chatId);
    if (profile?.tip_teaser) return profile.tip_teaser.slice(0, 64);
  }
  const s = await db.getAppSettings();
  return (s.tip_teaser || "🔐").slice(0, 64);
}

function autoTipButtonLabel(text: string, prefix: string, fallback: string): string {
  const t = text.toLowerCase();
  const p = prefix || "🔥";
  if (!t.trim()) return `${p}  ${fallback}`;
  if (/\btoss\b/.test(t)) return `${p}  Toss`;
  if (/\b(2nd|second)\b/.test(t) && /\b(inn|inning)/.test(t)) return `${p}  Second innings`;
  if (/\bsecond\s*inn/.test(t)) return `${p}  Second innings`;
  if (/\bpower\s*play\b|\bpp\b/.test(t)) return `${p}  Powerplay`;
  if (/\b(result|final|jeet|winner)\b/.test(t)) return `${p}  Result`;
  if (/\b(start|starting|shuru|kick\s*off|match\s*start)\b/.test(t)) return `${p}  Start match`;
  if (/\blive\b/.test(t)) return `${p}  Live`;
  if (/\b(session|over|overs)\b/.test(t)) return `${p}  Session`;
  if (/\bdesert\b|\bgulf\b/.test(t)) return `${p}  Open match`;
  if (/\blotus|online\s*book|bonus\s+on|refill|wa\.link/.test(t)) return `${p}  Open update`;
  if (/\bvoice\b/.test(t)) return `${p}  Voice`;
  if (/\b(photo|album|gif|video)\b/.test(t)) return `${p}  Open`;

  const head = tipHeadline(text)
    .replace(/[🔥🏏🇮🇳🇦🇺🎯📌✅👀❤✍️™👑]+/g, "")
    .replace(/\.{2,}/g, "")
    .trim()
    .slice(0, 22);
  if (head.length >= 3) return `${p}  ${head}`;
  return `${p}  ${fallback || "Open tip"}`;
}

export async function tipButtonLabel(
  text: string,
  chatId?: number | null
): Promise<string> {
  if (chatId) {
    const profile = await db.getChannelTipProfile(chatId);
    if (profile?.tip_button_label) return profile.tip_button_label.slice(0, 64);
  }
  const s = await db.getAppSettings();
  const prefix = s.tip_button_prefix || "🔥";
  const fallback = s.tip_button_fallback || "Open";
  if (!s.tip_auto_label) return `${prefix}  ${fallback}`.slice(0, 64);
  return autoTipButtonLabel(text, prefix, fallback).slice(0, 64);
}

export async function tipRevealKeyboard(
  fullTipText: string,
  messageId?: number | null,
  chatId?: number | null
) {
  const label = await tipButtonLabel(fullTipText, chatId);
  return {
    inline_keyboard: [
      [
        {
          text: label.slice(0, 64),
          callback_data: tipCallbackData(messageId),
        },
      ],
    ],
  };
}
