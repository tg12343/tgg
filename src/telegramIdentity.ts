import * as db from "./db.js";
import * as tg from "./tg.js";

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
    /(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/(?:s\/)?@?([A-Za-z0-9_]{4,32})/i
  );
  if (link) t = link[1];

  t = t.replace(/^@+/, "").trim();
  if (!t) return null;

  if (/^\d{5,15}$/.test(t)) {
    return { kind: "id", stored: t, username: null, numericId: Number(t) };
  }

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

export type ResolvedTelegramChat = {
  id: number;
  username: string | null;
  /** chat_id for Bot API sendMessage — numeric or @username */
  chatId: number | string;
};

/**
 * Resolve stored order identity to a numeric Telegram user id.
 * Fast path: already-numeric (linked on Start) → DB by @username → short DM probe.
 * Skips slow getChat(@user) which often hangs/fails for private accounts.
 */
export async function resolveTelegramChat(
  token: string,
  raw: string | number
): Promise<ResolvedTelegramChat> {
  const parsed = parseTelegramIdentity(String(raw));
  if (!parsed) {
    throw Object.assign(new Error("Invalid Telegram username or ID"), { status: 400 });
  }

  // Already linked to numeric chat id (e.g. after Start deep link) — no Telegram round-trip
  if (parsed.kind === "id" && parsed.numericId) {
    const existing = await db.getUser(parsed.numericId);
    return {
      id: parsed.numericId,
      username: existing?.username
        ? String(existing.username).toLowerCase()
        : null,
      chatId: parsed.numericId,
    };
  }

  const username = parsed.username!;
  const at = `@${username}`;

  const existing = await db.findUserByUsername(username);
  if (existing?.telegram_id != null) {
    const id = Number(existing.telegram_id);
    if (Number.isFinite(id) && id > 0) {
      return { id, username, chatId: id };
    }
  }

  // User already started bot — sendMessage by @username is enough (fast fail if not)
  try {
    const msg = await tg.sendMessage(token, at, "\u200b");
    const id = Number(msg?.chat?.id);
    const mid = Number(msg?.message_id || 0);
    if (Number.isFinite(id) && id !== 0) {
      if (mid) tg.deleteMessage(token, id, mid).catch(() => undefined);
      return {
        id,
        username: msg?.chat?.username
          ? String(msg.chat.username).toLowerCase()
          : username,
        chatId: id,
      };
    }
  } catch (err: any) {
    throw Object.assign(
      new Error(
        `Could not message ${at}. Ask them to open the bot and tap Start, then Approve again. (${err?.message || "unreachable"})`
      ),
      { status: 400 }
    );
  }

  throw Object.assign(
    new Error(
      `Could not resolve ${at}. Ask them to open the bot and tap Start, then Approve again.`
    ),
    { status: 400 }
  );
}
