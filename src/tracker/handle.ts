import * as db from "../db.js";
import * as tg from "../tg.js";
import * as store from "./store.js";

type Json = Record<string, any>;

export async function handleTrackerUpdate(
  token: string,
  update: Json,
  botId: number
) {
  if (update.my_chat_member) {
    return handleMyChatMember(token, update, botId);
  }
  if (update.chat_member) {
    return handleChatMember(update, botId);
  }
  const msg = update.message;
  if (msg?.chat?.type === "private") {
    const text = String(msg.text || "");
    const fromId = Number(msg.from?.id || 0);
    if (!fromId) return { action: "ignored" };
    if (text.startsWith("/start") || text.startsWith("/help")) {
      const me = await tg.getMe(token);
      const uname = me.username || "the_bot";
      await tg.sendMessage(
        token,
        fromId,
        [
          "Join tracker bot.",
          "",
          "Add me as admin on a public channel (need Chat members permission).",
          "I only store join/leave events. I do not post.",
          "",
          `Add as administrator: https://t.me/${uname}?startchannel`,
        ].join("\n")
      );
      return { action: "help" };
    }
  }
  return { action: "ignored" };
}

async function handleMyChatMember(token: string, update: Json, botId: number) {
  const cm = update.my_chat_member || {};
  const chat = cm.chat || {};
  const chatType = String(chat.type || "");
  if (!["channel", "supergroup"].includes(chatType)) {
    return { action: "ignored", reason: "bad_type" };
  }
  const newMember = cm.new_chat_member || {};
  const person = newMember.user || {};
  if (Number(person.id || 0) !== Number(botId)) {
    return { action: "ignored", reason: "not_bot" };
  }
  const status = String(newMember.status || "");
  const chatId = Number(chat.id);
  const present = ["administrator", "member", "restricted", "creator"].includes(status);
  await store.upsertTrackerChannel({
    chatId,
    title: chat.title,
    username: chat.username,
    chatType,
    botStatus: status,
    status: present ? "active" : "left",
    addedByUserId: Number(cm.from?.id || 0) || null,
  });
  if (present && chatType === "channel" && status !== "administrator") {
    try {
      await tg.leaveChat(token, chatId);
      await store.upsertTrackerChannel({
        chatId,
        title: chat.title,
        username: chat.username,
        chatType,
        botStatus: "left_not_admin",
        status: "left",
      });
      return { action: "left_not_admin", chat_id: chatId };
    } catch {
      /* stay */
    }
  }
  return { action: present ? "channel_active" : "channel_left", chat_id: chatId, status };
}

async function handleChatMember(update: Json, botId: number) {
  const cm = update.chat_member || {};
  const chat = cm.chat || {};
  const chatType = String(chat.type || "");
  if (!["channel", "supergroup"].includes(chatType)) {
    return { action: "ignored", reason: "bad_type" };
  }
  const newMember = cm.new_chat_member || {};
  const person = newMember.user || {};
  const userId = Number(person.id || 0);
  if (!userId || userId === Number(botId)) {
    return { action: "ignored", reason: "bot_or_invalid" };
  }
  const chatId = Number(chat.id);
  const status = String(newMember.status || "member");
  const present = ["member", "administrator", "creator", "restricted"].includes(status);

  await store.upsertTrackerChannel({
    chatId,
    title: chat.title,
    username: chat.username,
    chatType,
    status: "active",
    botStatus: "administrator",
  });

  await store.upsertTrackerMember({
    chatId,
    userId,
    username: person.username,
    firstName: person.first_name,
    lastName: person.last_name,
    languageCode: person.language_code,
    isPremium: Boolean(person.is_premium),
    isBot: Boolean(person.is_bot),
    status,
  });

  // Keep the protection audience ledger current even if that bot was removed.
  try {
    const owned = await db.getChannelByChatId(chatId);
    if (owned) {
      await db.upsertAudienceMember({
        chatId,
        userId,
        username: person.username,
        firstName: person.first_name,
        lastName: person.last_name,
        languageCode: person.language_code,
        isPremium: Boolean(person.is_premium),
        isBot: Boolean(person.is_bot),
        status,
        chatType,
        chatUsername: chat.username,
        chatTitle: chat.title,
        ownerTelegramId: owned.telegram_id != null ? Number(owned.telegram_id) : null,
        source: "tracker",
        tags: present ? ["joined", "tracker"] : ["left", "tracker"],
      });
    }
  } catch (err: any) {
    console.warn("audience mirror from tracker failed", err?.message || err);
  }

  return { action: present ? "joined" : "left", chat_id: chatId, user_id: userId };
}
