/**
 * Turn AI / draft text into Telegram HTML so bold + spacing render correctly.
 */
import { BRAND_NAME, RULE } from "./brand.js";

/** Escape &, then protect allowed tags; convert *bold* leftovers. */
export function toTelegramHtml(raw: string): string {
  let s = (raw || "").trim();
  if (!s) return s;

  // Markdown-style *bold* → HTML (common model output)
  s = s.replace(/\*([^*\n]+)\*/g, "<b>$1</b>");

  // Escape naked &
  s = s.replace(/&(?!(amp|lt|gt|quot|#\d+);)/gi, "&amp;");

  // Escape < > that are not allowed Telegram HTML tags
  s = s.replace(/<(?!\/?(?:b|strong|i|em|u|s|code|pre|a)(?:\s|>|\/))/gi, "&lt;");
  // Close stray > is fine; Telegram is lenient. Escape lone > only when weird — skip.

  // Normalize: blank line after first headline if missing
  const lines = s.split("\n").map((l) => l.trimEnd());
  if (lines.length >= 2 && lines[0] && lines[1] !== "") {
    lines.splice(1, 0, "");
  }

  // Collapse 3+ blank lines → 1
  return lines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function stampHtml(): string {
  return `\n\n${RULE}\n🛡 <b>${BRAND_NAME}</b>`;
}

export function buildEchoHtml(body: string): string {
  return (toTelegramHtml(body) + stampHtml()).trim();
}

/** Caption-safe (Telegram max 1024). Keeps stamp short. */
export function buildEchoCaption(body: string): string {
  const core = toTelegramHtml(body);
  const stamped = `${core}\n\n🛡 <b>${BRAND_NAME}</b>`.trim();
  if (stamped.length <= 1024) return stamped;
  const room = 1024 - `\n\n🛡 ${BRAND_NAME}`.length;
  return `${core.slice(0, Math.max(0, room)).trim()}\n\n🛡 <b>${BRAND_NAME}</b>`;
}
