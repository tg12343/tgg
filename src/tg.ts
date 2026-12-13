import { botToken, echoEnabled, echoMarker, echoSuffix } from "./config.js";

async function apiCall(
  token: string,
  method: string,
  payload: Record<string, unknown> = {},
  opts: { timeoutMs?: number } = {}
) {
  const timeoutMs = opts.timeoutMs ?? 8_000;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
  } catch (err: any) {
    if (err?.name === "AbortError") {
      throw new Error(`Telegram ${method}: timed out after ${timeoutMs}ms`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
  const body = (await res.json()) as { ok: boolean; result?: unknown; description?: string };
  if (!res.ok || !body.ok) {
    throw new Error(`Telegram ${method}: ${body.description || res.status}`);
  }
  return body.result as any;
}

export { botToken, echoEnabled, echoMarker, echoSuffix };

export async function getMe(token: string) {
  return apiCall(token, "getMe");
}

export async function sendMessage(
  token: string,
  chatId: string | number | null | undefined,
  text: string,
  opts: {
    reply_markup?: unknown;
    parse_mode?: string;
    /** Exact Telegram formatting — preferred over parse_mode when present. */
    entities?: unknown[];
    protect_content?: boolean;
    /** Private-to-one-user reply (Bot API ephemeral). chat_id optional when answering a callback. */
    ephemeral_message_parameters?: {
      callback_query_id?: string;
      receiver_user_id?: number;
      replace_callback_query_message?: boolean;
    };
  } = {}
) {
  const t = opts.entities?.length ? text : text.trim();
  if (!t) throw new Error("text is empty");
  const payload: Record<string, unknown> = {
    text: t,
    disable_web_page_preview: true,
  };
  // chat_id optional for ephemeral callback replies
  if (chatId != null && chatId !== "") payload.chat_id = chatId;
  if (opts.reply_markup) payload.reply_markup = opts.reply_markup;
  // entities and parse_mode are mutually exclusive — entities win (exact bold/emoji)
  if (opts.entities?.length) payload.entities = opts.entities;
  else if (opts.parse_mode) payload.parse_mode = opts.parse_mode;
  if (opts.protect_content) payload.protect_content = true;
  if (opts.ephemeral_message_parameters) {
    payload.ephemeral_message_parameters = opts.ephemeral_message_parameters;
  }
  return apiCall(token, "sendMessage", payload);
}

export async function editMessageText(
  token: string,
  chatId: string | number,
  messageId: number,
  text: string,
  opts: { reply_markup?: unknown; parse_mode?: string } = {}
) {
  const payload: Record<string, unknown> = {
    chat_id: chatId,
    message_id: messageId,
    text: text.trim(),
    disable_web_page_preview: true,
  };
  if (opts.reply_markup) payload.reply_markup = opts.reply_markup;
  if (opts.parse_mode) payload.parse_mode = opts.parse_mode;
  return apiCall(token, "editMessageText", payload);
}

export async function getStickerSet(token: string, name: string) {
  return apiCall(token, "getStickerSet", { name });
}

export async function sendSticker(
  token: string,
  chatId: string | number,
  sticker: string,
  opts: {
    reply_markup?: unknown;
    protect_content?: boolean;
  } = {}
) {
  const payload: Record<string, unknown> = {
    chat_id: chatId,
    sticker,
  };
  if (opts.reply_markup) payload.reply_markup = opts.reply_markup;
  if (opts.protect_content) payload.protect_content = true;
  return apiCall(token, "sendSticker", payload);
}

/** Exact clone — keeps bold/italic/links/custom emoji/stickers/GIFs/media as Telegram stored them. */
export async function copyMessage(
  token: string,
  chatId: string | number,
  fromChatId: string | number,
  messageId: number,
  opts: {
    protect_content?: boolean;
    reply_markup?: unknown;
    caption?: string;
    parse_mode?: string;
  } = {}
) {
  const payload: Record<string, unknown> = {
    chat_id: chatId,
    from_chat_id: fromChatId,
    message_id: messageId,
  };
  if (opts.protect_content) payload.protect_content = true;
  if (opts.reply_markup) payload.reply_markup = opts.reply_markup;
  if (opts.caption != null) payload.caption = opts.caption;
  if (opts.parse_mode) payload.parse_mode = opts.parse_mode;
  return apiCall(token, "copyMessage", payload);
}

/** Album-safe multi clone — Telegram keeps media_group grouping. Max 100 ids. */
export async function copyMessages(
  token: string,
  chatId: string | number,
  fromChatId: string | number,
  messageIds: number[],
  opts: { protect_content?: boolean } = {}
) {
  const ids = [...new Set(messageIds.map(Number).filter((n) => Number.isFinite(n)))].sort(
    (a, b) => a - b
  );
  if (!ids.length) throw new Error("copyMessages: empty message_ids");
  const payload: Record<string, unknown> = {
    chat_id: chatId,
    from_chat_id: fromChatId,
    message_ids: ids.slice(0, 100),
  };
  if (opts.protect_content) payload.protect_content = true;
  return apiCall(token, "copyMessages", payload);
}

export async function deleteMessages(
  token: string,
  chatId: string | number,
  messageIds: number[]
) {
  const ids = [...new Set(messageIds.map(Number).filter((n) => Number.isFinite(n)))].sort(
    (a, b) => a - b
  );
  if (!ids.length) return true;
  return apiCall(token, "deleteMessages", {
    chat_id: chatId,
    message_ids: ids.slice(0, 100),
  });
}

export type EphemeralOpts = {
  callback_query_id?: string;
  receiver_user_id?: number;
  replace_callback_query_message?: boolean;
};

type MediaSendOpts = {
  caption?: string;
  reply_markup?: unknown;
  parse_mode?: string;
  caption_entities?: unknown[];
  protect_content?: boolean;
  ephemeral_message_parameters?: EphemeralOpts;
};

function applyMediaOpts(payload: Record<string, unknown>, chatId: string | number | null | undefined, opts: MediaSendOpts) {
  if (chatId != null && chatId !== "") payload.chat_id = chatId;
  if (opts.caption) payload.caption = opts.caption;
  if (opts.reply_markup) payload.reply_markup = opts.reply_markup;
  if (opts.caption_entities?.length) payload.caption_entities = opts.caption_entities;
  else if (opts.parse_mode) payload.parse_mode = opts.parse_mode;
  if (opts.protect_content) payload.protect_content = true;
  if (opts.ephemeral_message_parameters) {
    payload.ephemeral_message_parameters = opts.ephemeral_message_parameters;
  }
}

export async function sendPhoto(
  token: string,
  chatId: string | number | null | undefined,
  photo: string,
  opts: MediaSendOpts = {}
) {
  const payload: Record<string, unknown> = { photo };
  applyMediaOpts(payload, chatId, opts);
  return apiCall(token, "sendPhoto", payload);
}

export async function sendVideo(
  token: string,
  chatId: string | number | null | undefined,
  video: string,
  opts: MediaSendOpts = {}
) {
  const payload: Record<string, unknown> = { video };
  applyMediaOpts(payload, chatId, opts);
  return apiCall(token, "sendVideo", payload);
}

export async function sendAnimation(
  token: string,
  chatId: string | number | null | undefined,
  animation: string,
  opts: MediaSendOpts = {}
) {
  const payload: Record<string, unknown> = { animation };
  applyMediaOpts(payload, chatId, opts);
  return apiCall(token, "sendAnimation", payload);
}

export async function sendVoice(
  token: string,
  chatId: string | number | null | undefined,
  voice: string,
  opts: MediaSendOpts = {}
) {
  const payload: Record<string, unknown> = { voice };
  applyMediaOpts(payload, chatId, opts);
  return apiCall(token, "sendVoice", payload);
}

export async function sendVideoNote(
  token: string,
  chatId: string | number | null | undefined,
  videoNote: string,
  opts: {
    protect_content?: boolean;
    reply_markup?: unknown;
    ephemeral_message_parameters?: EphemeralOpts;
  } = {}
) {
  const payload: Record<string, unknown> = { video_note: videoNote };
  if (chatId != null && chatId !== "") payload.chat_id = chatId;
  if (opts.reply_markup) payload.reply_markup = opts.reply_markup;
  if (opts.protect_content) payload.protect_content = true;
  if (opts.ephemeral_message_parameters) {
    payload.ephemeral_message_parameters = opts.ephemeral_message_parameters;
  }
  return apiCall(token, "sendVideoNote", payload);
}

export async function sendMediaGroup(
  token: string,
  chatId: string | number | null | undefined,
  media: Array<{
    type: "photo" | "video";
    media: string;
    caption?: string;
    parse_mode?: string;
    caption_entities?: unknown[];
  }>,
  opts: {
    protect_content?: boolean;
    ephemeral_message_parameters?: EphemeralOpts;
  } = {}
) {
  if (!media.length) throw new Error("sendMediaGroup: empty media");
  const payload: Record<string, unknown> = { media };
  if (chatId != null && chatId !== "") payload.chat_id = chatId;
  if (opts.protect_content) payload.protect_content = true;
  if (opts.ephemeral_message_parameters) {
    payload.ephemeral_message_parameters = opts.ephemeral_message_parameters;
  }
  return apiCall(token, "sendMediaGroup", payload);
}

/** Upload PNG once (or reuse Telegram file_id). Avoids slow remote QR URL fetch. */
export async function sendPhotoUpload(
  token: string,
  chatId: string | number,
  photo: string | Buffer,
  opts: {
    caption?: string;
    reply_markup?: unknown;
    parse_mode?: string;
    protect_content?: boolean;
  } = {}
) {
  if (typeof photo === "string") {
    return sendPhoto(token, chatId, photo, opts);
  }

  const form = new FormData();
  form.append("chat_id", String(chatId));
  form.append("photo", new Blob([new Uint8Array(photo)], { type: "image/png" }), "qr.png");
  if (opts.caption) form.append("caption", opts.caption);
  if (opts.parse_mode) form.append("parse_mode", opts.parse_mode);
  if (opts.reply_markup) form.append("reply_markup", JSON.stringify(opts.reply_markup));
  if (opts.protect_content) form.append("protect_content", "true");

  const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
    method: "POST",
    body: form,
  });
  const body = (await res.json()) as { ok: boolean; result?: any; description?: string };
  if (!res.ok || !body.ok) {
    throw new Error(`Telegram sendPhoto: ${body.description || res.status}`);
  }
  return body.result as any;
}

export function photoFileId(msg: any): string | null {
  const sizes = msg?.photo;
  if (!Array.isArray(sizes) || !sizes.length) return null;
  return String(sizes[sizes.length - 1]?.file_id || "") || null;
}

export async function answerCallbackQuery(
  token: string,
  id: string,
  text?: string,
  showAlert = false
) {
  const payload: Record<string, unknown> = { callback_query_id: id };
  if (text) payload.text = text;
  if (showAlert) payload.show_alert = true;
  return apiCall(token, "answerCallbackQuery", payload);
}

export async function setMyCommands(token: string, commands: unknown[]) {
  return apiCall(token, "setMyCommands", { commands });
}

export async function setMyDescription(token: string, description: string) {
  return apiCall(token, "setMyDescription", { description });
}

export async function setMyShortDescription(token: string, description: string) {
  return apiCall(token, "setMyShortDescription", { short_description: description });
}

/** Display name shown in Telegram (Add Bot sheet, chats). */
export async function setMyName(token: string, name: string) {
  return apiCall(token, "setMyName", { name });
}

export async function getChat(token: string, chatId: string | number) {
  return apiCall(token, "getChat", { chat_id: chatId });
}

export async function getChatMember(token: string, chatId: string | number, userId: number) {
  return apiCall(token, "getChatMember", { chat_id: chatId, user_id: userId });
}

export async function getChatMemberCount(token: string, chatId: string | number): Promise<number> {
  const n = await apiCall(token, "getChatMemberCount", { chat_id: chatId });
  return Number(n);
}

export async function leaveChat(token: string, chatId: string | number) {
  return apiCall(token, "leaveChat", { chat_id: chatId });
}

export async function deleteMessage(token: string, chatId: string | number, messageId: number) {
  return apiCall(token, "deleteMessage", { chat_id: chatId, message_id: messageId });
}

export async function editMessageReplyMarkup(
  token: string,
  chatId: string | number,
  messageId: number,
  replyMarkup: unknown
) {
  return apiCall(token, "editMessageReplyMarkup", {
    chat_id: chatId,
    message_id: messageId,
    reply_markup: replyMarkup,
  });
}

/** Delete a private ephemeral tip (Bot API). */
export async function deleteEphemeralMessage(
  token: string,
  chatId: string | number,
  receiverUserId: number,
  ephemeralMessageId: number
) {
  return apiCall(token, "deleteEphemeralMessage", {
    chat_id: chatId,
    receiver_user_id: receiverUserId,
    ephemeral_message_id: ephemeralMessageId,
  });
}

export async function deleteWebhook(token: string, dropPending = false) {
  return apiCall(token, "deleteWebhook", { drop_pending_updates: dropPending });
}

export async function setWebhook(token: string, url: string, secret?: string) {
  const payload: Record<string, unknown> = {
    url,
    drop_pending_updates: false,
    allowed_updates: [
      "message",
      "channel_post",
      "edited_message",
      "edited_channel_post",
      "callback_query",
      "my_chat_member",
      "chat_member",
    ],
  };
  if (secret) payload.secret_token = secret;
  return apiCall(token, "setWebhook", payload);
}

export async function getWebhookInfo(token: string) {
  return apiCall(token, "getWebhookInfo");
}

export async function getUpdates(
  token: string,
  offset?: number,
  timeout = 25,
  allowedUpdates?: string[]
) {
  const payload: Record<string, unknown> = {
    timeout,
    allowed_updates: allowedUpdates || [
      "message",
      "channel_post",
      "edited_message",
      "edited_channel_post",
      "callback_query",
      "my_chat_member",
      "chat_member",
    ],
  };
  if (offset != null) payload.offset = offset;
  // Long poll — longer fetch timeout
  const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout((timeout + 10) * 1000),
  });
  const body = (await res.json()) as { ok: boolean; result?: any[]; description?: string };
  if (!res.ok || !body.ok) throw new Error(body.description || `getUpdates ${res.status}`);
  return body.result || [];
}

export function normalizeUpdate(update: any) {
  const msg =
    update.message ||
    update.channel_post ||
    update.edited_message ||
    update.edited_channel_post;
  if (!msg) return null;
  const chat = msg.chat || {};
  const user = msg.from || {};
  const caption = typeof msg.caption === "string" ? msg.caption : "";
  const bodyText = typeof msg.text === "string" ? msg.text : "";
  const photoId = photoFileId(msg);
  const hasCaption = Boolean(caption.trim());
  const hasTextBody = Boolean(bodyText.trim());
  const videoId = msg.video?.file_id ? String(msg.video.file_id) : null;
  const voiceId = msg.voice?.file_id ? String(msg.voice.file_id) : null;
  const videoNoteId = msg.video_note?.file_id ? String(msg.video_note.file_id) : null;
  const animationId = msg.animation?.file_id ? String(msg.animation.file_id) : null;
  const viaBot = msg.via_bot || null;
  return {
    update_id: update.update_id,
    kind: chat.type === "channel" ? "channel_post" : "message",
    is_edit: Boolean(update.edited_message || update.edited_channel_post),
    chat_id: chat.id,
    chat_username: chat.username,
    chat_title: chat.title || chat.username || String(chat.id),
    chat_type: chat.type,
    from_id: user.id,
    from_is_bot: Boolean(user.is_bot),
    via_bot_id: viaBot?.id != null ? Number(viaBot.id) : null,
    from_name: user.first_name || user.username || "channel/unknown",
    message_id: msg.message_id,
    /** Body text or caption (for tip storage). */
    text: bodyText || caption || "",
    caption,
    has_text_body: hasTextBody,
    has_caption: hasCaption,
    photo_file_id: photoId,
    video_file_id: videoId,
    voice_file_id: voiceId,
    video_note_file_id: videoNoteId,
    animation_file_id: animationId,
    has_photo: Boolean(photoId),
    has_video: Boolean(videoId),
    is_voice: Boolean(voiceId),
    is_video_note: Boolean(videoNoteId),
    is_sticker: Boolean(msg.sticker),
    is_animation: Boolean(animationId),
    /** Inline / reply keyboards — copyMessage does not keep these unless re-attached. */
    reply_markup: msg.reply_markup || null,
    /** Formatting (bold/italic/links/custom emoji) — UTF-16 offsets. */
    entities: Array.isArray(msg.entities)
      ? msg.entities
      : Array.isArray(msg.caption_entities)
        ? msg.caption_entities
        : null,
    has_protect_content: Boolean(msg.has_protected_content),
    media_group_id: msg.media_group_id ? String(msg.media_group_id) : null,
    date: msg.date,
  };
}
