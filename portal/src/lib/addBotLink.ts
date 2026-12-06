import { BRAND } from "@/lib/brand";

/**
 * Every channel admin flag Telegram documents for ?startchannel&admin=
 * Use literal `+` (not %2B) — Telegram clients split on `+`.
 * https://core.telegram.org/api/links
 */
export const CHANNEL_ADMIN_RIGHTS = [
  // Manage Messages (Post / Edit / Delete)
  "post_messages",
  "edit_messages",
  "delete_messages",
  // Manage Stories
  "post_stories",
  "edit_stories",
  "delete_stories",
  // Rest
  "change_info",
  "restrict_members",
  "invite_users",
  "pin_messages",
  "manage_topics",
  "promote_members",
  "manage_video_chats",
  "manage_chat",
  "manage_direct_messages",
  "manage_tags",
  // Bot API 10.3+ — “Send Welcome Messages” in Telegram UI
  "send_welcome_messages",
] as const;

export function addBotAsAdminUrl(botUsername = BRAND.botUsername): string {
  const bot = String(botUsername || "Tg_Protection_agent").replace(/^@/, "");
  const admin = CHANNEL_ADMIN_RIGHTS.join("+");
  // Native scheme keeps `+` intact (browsers often turn + into spaces on https redirects)
  return `tg://resolve?domain=${bot}&startchannel&admin=${admin}`;
}

/** https fallback if tg:// is blocked */
export function addBotAsAdminHttpsUrl(botUsername = BRAND.botUsername): string {
  const bot = String(botUsername || "Tg_Protection_agent").replace(/^@/, "");
  const admin = CHANNEL_ADMIN_RIGHTS.join("+");
  return `https://t.me/${bot}?startchannel&admin=${admin}`;
}
