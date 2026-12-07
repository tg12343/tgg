/**
 * Scenario stickers for public tip teasers.
 * Pack: https://t.me/addstickers/TGProtectionV2_by_Tg_Protection_agent
 */
import { env } from "./config.js";
import * as tg from "./tg.js";

export type TipScenario =
  | "match_winner"
  | "entries"
  | "ghoda_entry"
  | "voice_note"
  | "no_cutting_win"
  | "cash_out"
  | "good_morning"
  | "good_night"
  | "motivation"
  | "promo_update"
  | "live"
  | "result"
  | "toss"
  | "start_match"
  | "tip";

const DEFAULT_SET = "TGProtectionV2_by_Tg_Protection_agent";

/** Emoji used when publishing the pack (one per sticker) — must match upload. */
export const SCENARIO_EMOJI: Record<TipScenario, string> = {
  match_winner: "🏆",
  entries: "🎟️",
  ghoda_entry: "🐴",
  voice_note: "🎤",
  no_cutting_win: "🔒",
  cash_out: "💰",
  good_morning: "🌅",
  good_night: "🌙",
  motivation: "💪",
  promo_update: "📢",
  live: "🔴",
  result: "✅",
  toss: "🪙",
  start_match: "🏏",
  tip: "🏆", // fallback → match winner sticker
};

/** Pack order (same as upload). */
const PACK_ORDER: TipScenario[] = [
  "match_winner",
  "entries",
  "ghoda_entry",
  "voice_note",
  "no_cutting_win",
  "cash_out",
  "good_morning",
  "good_night",
  "motivation",
  "promo_update",
  "live",
  "result",
  "toss",
  "start_match",
];

let cache: { at: number; byScenario: Partial<Record<TipScenario, string>> } | null = null;
const CACHE_MS = 6 * 60 * 60 * 1000;

export function tipStickerSetName(): string {
  return (env("TIP_STICKER_SET", DEFAULT_SET) || DEFAULT_SET).replace(/^@/, "").trim();
}

export function pickTipScenario(text: string): TipScenario {
  const t = String(text || "").toLowerCase();
  if (!t.trim()) return "tip";

  // Bare-media scenario hints from poller (no caption)
  if (/^voice\s*note$/.test(t.trim())) return "voice_note";
  if (/^gif\s*update$/.test(t.trim())) return "promo_update";
  if (/^video\s*tip$/.test(t.trim())) return "live";
  if (/^(photo\s*tip|album\s*tip)$/.test(t.trim())) return "tip";

  // Voice note / audio tip
  if (/\b(voice\s*note|audio\s*tip|voice\s*msg|vn\b|listen)\b/.test(t)) {
    return "voice_note";
  }

  // Ghoda / horse-style entry
  if (/\b(ghoda|ghod[ae]|horse\s*entry|race\s*entry)\b/.test(t)) {
    return "ghoda_entry";
  }

  // No cutting / full win locked
  if (/\b(no\s*cutting|without\s*cutting|full\s*win|lock(ed)?\s*win|no\s*cut)\b/.test(t)) {
    return "no_cutting_win";
  }

  // Cash out
  if (/\b(cash\s*out|cashout|book\s*profit|secure\s*profit)\b/.test(t)) {
    return "cash_out";
  }

  // Entries
  if (/\b(entr(y|ies)|ticket|join\s*now|slot|booking)\b/.test(t)) {
    return "entries";
  }

  // Promo / offer / links
  if (
    /\b(download|referral|refer|promo|bonus|offer|app\s*link|install|sign\s*up|register|invite|promotion)\b/.test(
      t
    ) ||
    /wa\.link|bit\.ly|t\.me\/\+|play\.google|apps\.apple/.test(t)
  ) {
    return "promo_update";
  }

  // Good morning / night
  if (/\b(good\s*morning|gm\b|suprabhat|subah)\b/.test(t)) return "good_morning";
  if (/\b(good\s*night|gn\b|shubh\s*ratri)\b/.test(t)) return "good_night";

  // Motivation
  if (/\b(motivation|motivational|believe|hustle|never\s*give\s*up|inspire)\b/.test(t)) {
    return "motivation";
  }

  // Toss
  if (/\b(toss)\b/.test(t)) return "toss";

  // Start match
  if (
    /\b(match\s*start|starting|line[- ]?up|xi\b|kick\s*off|shuru|about\s*to\s*start|warm[- ]?up|start\s*match)\b/.test(
      t
    )
  ) {
    return "start_match";
  }

  // Live
  if (
    /\b(live|over|overs|innings?|power\s*play|\bpp\b|session|between\s*overs|in[- ]play)\b/.test(t)
  ) {
    return "live";
  }

  // Result / winner
  if (
    /\b(result|final|scorecard|winner|jeet|won|loss\s*cut|losscut|match\s*winner)\b/.test(t)
  ) {
    if (/\b(match\s*winner|winner)\b/.test(t) && !/\b(result|scorecard)\b/.test(t)) {
      return "match_winner";
    }
    return "result";
  }

  if (/\b(match\s*winner)\b/.test(t)) return "match_winner";

  // News / update without promo → result-style tip fallback
  if (/\b(news|update|breaking|headline)\b/.test(t)) return "result";

  return "tip";
}

function emojiOf(sticker: any): string {
  return String(sticker?.emoji || sticker?.custom_emoji_id || "").trim();
}

export async function loadTipStickerFileIds(
  token: string,
  force = false
): Promise<Partial<Record<TipScenario, string>>> {
  if (!force && cache && Date.now() - cache.at < CACHE_MS && cache.byScenario.tip) {
    return cache.byScenario;
  }
  const name = tipStickerSetName();
  const set = await tg.getStickerSet(token, name);
  const stickers: any[] = Array.isArray(set?.stickers) ? set.stickers : [];
  const byScenario: Partial<Record<TipScenario, string>> = {};

  for (const [scenario, emoji] of Object.entries(SCENARIO_EMOJI) as Array<
    [TipScenario, string]
  >) {
    if (scenario === "tip") continue;
    const hit = stickers.find((s) => emojiOf(s).includes(emoji) || emojiOf(s) === emoji);
    if (hit?.file_id) byScenario[scenario] = String(hit.file_id);
  }

  // Fallback: pack order if emoji mapping missed some
  for (let i = 0; i < PACK_ORDER.length; i++) {
    const sc = PACK_ORDER[i];
    if (!byScenario[sc] && stickers[i]?.file_id) {
      byScenario[sc] = String(stickers[i].file_id);
    }
  }

  // Generic tip → match winner (first) or any available
  byScenario.tip =
    byScenario.match_winner ||
    byScenario.result ||
    (stickers[0]?.file_id ? String(stickers[0].file_id) : undefined);

  cache = { at: Date.now(), byScenario };
  return byScenario;
}

export async function resolveTipStickerFileId(
  token: string,
  text: string
): Promise<{ scenario: TipScenario; fileId: string | null }> {
  const scenario = pickTipScenario(text);
  try {
    const map = await loadTipStickerFileIds(token);
    const fileId = map[scenario] || map.tip || null;
    return { scenario, fileId };
  } catch (err: any) {
    console.warn("tip sticker set load failed", err?.message || err);
    return { scenario, fileId: null };
  }
}
