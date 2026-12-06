/**
 * Telegram MessageEntity ↔ HTML helpers.
 * Offsets/lengths are UTF-16 code units (same as JS string indices for BMP + surrogates).
 */

export type TgEntity = {
  type: string;
  offset: number;
  length: number;
  url?: string;
  user?: { id?: number };
  language?: string;
  custom_emoji_id?: string;
};

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function openTag(e: TgEntity): string {
  switch (e.type) {
    case "bold":
      return "<b>";
    case "italic":
      return "<i>";
    case "underline":
      return "<u>";
    case "strikethrough":
      return "<s>";
    case "spoiler":
      return '<span class="tg-spoiler">';
    case "code":
      return "<code>";
    case "pre":
      return e.language ? `<pre language="${escapeHtml(e.language)}">` : "<pre>";
    case "text_link":
      return `<a href="${escapeHtml(String(e.url || ""))}">`;
    case "text_mention":
      return e.user?.id ? `<a href="tg://user?id=${Number(e.user.id)}">` : "";
    case "blockquote":
      return "<blockquote>";
    case "expandable_blockquote":
      return "<blockquote expandable>";
    case "custom_emoji":
      return e.custom_emoji_id
        ? `<tg-emoji emoji-id="${escapeHtml(String(e.custom_emoji_id))}">`
        : "";
    default:
      return "";
  }
}

function closeTag(e: TgEntity): string {
  switch (e.type) {
    case "bold":
      return "</b>";
    case "italic":
      return "</i>";
    case "underline":
      return "</u>";
    case "strikethrough":
      return "</s>";
    case "spoiler":
      return "</span>";
    case "code":
      return "</code>";
    case "pre":
      return "</pre>";
    case "text_link":
    case "text_mention":
      return e.type === "text_mention" && !e.user?.id ? "" : "</a>";
    case "blockquote":
    case "expandable_blockquote":
      return "</blockquote>";
    case "custom_emoji":
      return e.custom_emoji_id ? "</tg-emoji>" : "";
    default:
      return "";
  }
}

/** Convert plain text + entities into Telegram HTML (preserves bold/links/custom emoji). */
export function entitiesToHtml(text: string, entities?: TgEntity[] | null): string {
  const list = Array.isArray(entities)
    ? [...entities].filter((e) => e && Number.isFinite(e.offset) && Number.isFinite(e.length))
    : [];
  if (!list.length) return escapeHtml(text);

  type Edge = { i: number; kind: "start" | "end"; e: TgEntity; ord: number };
  const edges: Edge[] = [];
  list.forEach((e, ord) => {
    const start = Math.max(0, Math.min(text.length, Number(e.offset)));
    const end = Math.max(start, Math.min(text.length, start + Number(e.length)));
    edges.push({ i: start, kind: "start", e: { ...e, offset: start, length: end - start }, ord });
    edges.push({ i: end, kind: "end", e: { ...e, offset: start, length: end - start }, ord });
  });

  // Ends before starts at same index; longer ends first; shorter starts first (nesting)
  edges.sort((a, b) => {
    if (a.i !== b.i) return a.i - b.i;
    if (a.kind !== b.kind) return a.kind === "end" ? -1 : 1;
    if (a.kind === "end") return b.e.length - a.e.length || b.ord - a.ord;
    return a.e.length - b.e.length || a.ord - b.ord;
  });

  let out = "";
  let cursor = 0;
  for (const edge of edges) {
    if (edge.i > cursor) {
      out += escapeHtml(text.slice(cursor, edge.i));
      cursor = edge.i;
    }
    out += edge.kind === "start" ? openTag(edge.e) : closeTag(edge.e);
  }
  if (cursor < text.length) out += escapeHtml(text.slice(cursor));
  return out;
}

/** Strip HTML tags for button labels / headlines. */
export function stripHtml(s: string): string {
  return String(s || "")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}
