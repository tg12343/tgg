/** Parse @username, t.me links, or numeric Telegram user id. */

export type TelegramIdentity = {
  kind: "id" | "username";
  /** Value stored on web_orders.telegram_id */
  stored: string;
  /** Username without @ (lowercase), when kind is username */
  username: string | null;
  numericId: number | null;
};

export function parseTelegramIdentity(input: string): TelegramIdentity | null {
  let t = String(input || "").trim();
  if (!t) return null;

  t = t.replace(/[\u2013\u2014\u2212]/g, "-");

  const tgProto = t.match(/tg:\/\/resolve\?domain=([A-Za-z0-9_]{4,32})/i);
  if (tgProto) t = tgProto[1];

  const link = t.match(
    /(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/(?:s\/)?@?([A-Za-z0-9_]{4,32})/i,
  );
  if (link) t = link[1];

  t = t.replace(/^@+/, "").trim();
  if (!t) return null;

  if (/^\d{5,15}$/.test(t)) {
    return { kind: "id", stored: t, username: null, numericId: Number(t) };
  }

  // Public Telegram usernames: 5–32 chars, start with a letter
  if (/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(t)) {
    const username = t.toLowerCase();
    return { kind: "username", stored: username, username, numericId: null };
  }

  return null;
}

export function formatTelegramIdentity(input: string): string {
  const parsed = parseTelegramIdentity(input);
  if (!parsed) return String(input || "").trim();
  if (parsed.kind === "id") return parsed.stored;
  return `@${parsed.username}`;
}
