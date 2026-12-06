/**
 * Scenario stickers for public tip teasers (pack: TGProtection).
 * https://t.me/addstickers/TGProtection
 */
import { env } from "./config.js";
import * as tg from "./tg.js";

export type TipScenario = "match_start" | "live" | "offer" | "news" | "tip";

const DEFAULT_SET = "TGProtection";

/** Emoji used when publishing the pack (one per sticker). */
const SCENARIO_EMOJI: Record<TipScenario, string> = {
  match_start: "🏏",
  live: "⚡",
  offer: "🎁",
  news: "📰",
  tip: "✨",
};

let cache: { at: number; byScenario: Partial<Record<TipScenario, string>> } | null = null;
const CACHE_MS = 6 * 60 * 60 * 1000;

export function tipStickerSetName(): string {
  return (env("TIP_STICKER_SET", DEFAULT_SET) || DEFAULT_SET).replace(/^@/, "").trim();
}

export function pickTipScenario(text: string): TipScenario {
  const t = String(text || "").toLowerCase();
  if (!t.trim()) return "tip";

  if (
    /\b(download|referral|refer|promo|bonus|offer|app\s*link|install|sign\s*up|register|invite)\b/.test(
      t
    ) ||
    /wa\.link|bit\.ly|t\.me\/\+|play\.google|apps\.apple/.test(t)
  ) {
    return "offer";
  }
  if (
    /\b(news|update|breaking|result|final|scorecard|winner|jeet|headline)\b/.test(t)
  ) {
    return "news";
  }
  if (
    /\b(live|over|overs|innings?|power\s*play|\bpp\b|session|between\s*overs|in[- ]play)\b/.test(
      t
    )
  ) {
    return "live";
  }
  if (
    /\b(match\s*start|starting|toss|line[- ]?up|xi\b|kick\s*off|shuru|about\s*to\s*start|warm[- ]?up)\b/.test(
      t
    )
  ) {
    return "match_start";
  }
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
    const hit = stickers.find((s) => emojiOf(s).includes(emoji));
    if (hit?.file_id) byScenario[scenario] = String(hit.file_id);
  }

  // Fallback: pack order if emoji mapping missed some
  const order: TipScenario[] = ["match_start", "live", "offer", "news", "tip"];
  for (let i = 0; i < order.length; i++) {
    const sc = order[i];
    if (!byScenario[sc] && stickers[i]?.file_id) {
      byScenario[sc] = String(stickers[i].file_id);
    }
  }
  if (!byScenario.tip && stickers[0]?.file_id) {
    byScenario.tip = String(stickers[0].file_id);
  }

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
