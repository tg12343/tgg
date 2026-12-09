/**
 * Bot = channel protection + approve DMs.
 * Plans / payment / profile / channel onboarding live on the website + portal.
 */
import * as brand from "./brand.js";
import { portalBaseUrl, webBaseUrl } from "./config.js";
import * as db from "./db.js";
import { formatPeriod, remainingLabel } from "./plan.js";
import { getBotId, getBotUsername } from "./runtime.js";
import * as session from "./session.js";
import { getTip, parseTipCallbackData } from "./tipReveal.js";
import * as tg from "./tg.js";

type JsonObject = Record<string, any>;
type InlineButton = {
  text: string;
  callback_data?: string;
  url?: string;
  copy_text?: { text: string };
};
type ReplyMarkup = { inline_keyboard: InlineButton[][] };

const CHANNEL_ADMIN_RIGHTS = [
  "post_messages",
  "edit_messages",
  "delete_messages",
  "post_stories",
  "edit_stories",
  "delete_stories",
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
  "send_welcome_messages",
].join("+");

/** Keep chat clean — delete previous bot UI messages per user. */
const uiMsgs = new Map<number, number[]>();

export async function registerBotCommands(token: string): Promise<void> {
  await Promise.all([
    tg.setMyCommands(token, brand.BOT_COMMANDS),
    tg.setMyName(token, brand.BRAND_NAME).catch(() => undefined),
    tg.setMyShortDescription(token, brand.BOT_SHORT_DESCRIPTION).catch(() => undefined),
    tg.setMyDescription(token, brand.BOT_DESCRIPTION).catch(() => undefined),
  ]);
}

function kb(rows: InlineButton[][]): ReplyMarkup {
  return { inline_keyboard: rows };
}

function addUrl(botUsername: string): string {
  const bot = String(botUsername || "").replace(/^@/, "");
  // tg:// keeps `+` intact when opening from clients
  return `tg://resolve?domain=${bot}&startchannel&admin=${CHANNEL_ADMIN_RIGHTS}`;
}

/** First-time / non-members — landing only (no portal, no add-channel). */
function guestKb(): ReplyMarkup {
  return kb([[{ text: "🌐 Open website", url: webBaseUrl() }]]);
}

/** Paying members with portal login. */
function memberKb(botUsername: string, portalUrl: string): ReplyMarkup {
  return kb([
    [{ text: "Open portal", url: portalUrl }],
    [{ text: "➕ Add me to a channel", url: addUrl(botUsername) }],
    [{ text: "🌐 Website", url: webBaseUrl() }],
  ]);
}

function takeUiIds(chatId: number, keepId?: number | null): number[] {
  const prev = uiMsgs.get(chatId) || [];
  if (keepId == null) {
    uiMsgs.set(chatId, []);
    return prev;
  }
  const rest = prev.filter((id) => id !== keepId);
  uiMsgs.set(chatId, keepId ? [keepId] : []);
  return rest;
}

async function remember(chatId: number, messageId?: number | null) {
  if (!messageId) return;
  const cur = uiMsgs.get(chatId) || [];
  cur.push(messageId);
  uiMsgs.set(chatId, cur.slice(-6));
}

function deleteUiSoon(token: string, chatId: number, ids: number[]) {
  for (const id of ids) {
    tg.deleteMessage(token, chatId, id).catch(() => undefined);
  }
}

async function present(
  token: string,
  chatId: number,
  text: string,
  replyMarkup?: ReplyMarkup,
  opts: {
    replaceMessageId?: number | null;
  } = {}
) {
  if (opts.replaceMessageId) {
    try {
      const edited = await tg.editMessageText(token, chatId, opts.replaceMessageId, text, {
        reply_markup: replyMarkup,
        parse_mode: "HTML",
      });
      uiMsgs.set(chatId, [opts.replaceMessageId]);
      return edited || { message_id: opts.replaceMessageId };
    } catch {
      /* fall through */
    }
  }

  const oldIds = takeUiIds(chatId, opts.replaceMessageId ?? null);
  const msg = await tg.sendMessage(token, chatId, text, {
    reply_markup: replyMarkup,
    parse_mode: "HTML",
  });
  await remember(chatId, msg?.message_id);
  deleteUiSoon(token, chatId, oldIds);
  return msg;
}

async function state(telegramId: number) {
  await session.refresh(telegramId);
  if (!session.peek(telegramId)) {
    await session.ensure(telegramId);
  }
  return session.getBundle(telegramId);
}

function friendlyTgError(error: unknown): string {
  const raw = String((error as any)?.message || error || "");
  if (/chat not found/i.test(raw)) return "Channel not found — check the @username.";
  if (/bot is not a member/i.test(raw)) return "I’m not in that channel yet — add me as admin first.";
  if (/not enough rights/i.test(raw)) return "Need Post + Delete admin rights on the channel.";
  return `Telegram error: ${raw.slice(0, 160)}`;
}

function approvedPortalKb(
  creds: {
    username: string;
    password: string;
    portalUrl: string;
  },
  botUsername?: string
): ReplyMarkup {
  const rows: InlineButton[][] = [
    [{ text: "Open portal", url: creds.portalUrl }],
    [
      { text: "Copy username", copy_text: { text: creds.username } },
      { text: "Copy password", copy_text: { text: creds.password } },
    ],
  ];
  if (botUsername) {
    rows.splice(1, 0, [{ text: "➕ Add me to a channel", url: addUrl(botUsername) }]);
  }
  return kb(rows);
}

/** Notify customer after operator approves payment — brand welcome + login. */
export async function notifyPaymentApproved(
  token: string,
  telegramId: number,
  _botUsername: string,
  creds?: {
    username: string;
    password: string;
    portalUrl: string;
    returning?: boolean;
  } | null
): Promise<void> {
  // Lightweight name lookup — don't block approve on a full session rebuild
  let firstName = "there";
  try {
    const peeked = session.peek(telegramId);
    if (peeked?.first_name) {
      firstName = String(peeked.first_name).trim().split(/\s+/)[0] || firstName;
    } else {
      const u = await db.getUser(telegramId);
      if (u?.first_name) {
        firstName = String(u.first_name).trim().split(/\s+/)[0] || firstName;
      }
    }
  } catch {
    /* keep default */
  }

  const returning = Boolean(creds?.returning);
  const portal = creds?.portalUrl || portalBaseUrl();
  const user = creds?.username || "—";
  const pass = creds?.password || "—";

  const lines = returning
    ? [
        `🛡 <b>${brand.BRAND_NAME}</b>`,
        `<i>${brand.TAGLINE}</i>`,
        brand.RULE,
        `Welcome back, ${firstName}.`,
        ``,
        `Payment verified — your plan is updated.`,
        `Same portal login:`,
        ``,
        `Username · <code>${user}</code>`,
        `Password · <code>${pass}</code>`,
      ]
    : [
        `🛡 <b>${brand.BRAND_NAME}</b>`,
        `<i>${brand.TAGLINE}</i>`,
        brand.RULE,
        `Hi ${firstName},`,
        ``,
        `Payment verified. You're in.`,
        ``,
        `Username · <code>${user}</code>`,
        `Password · <code>${pass}</code>`,
        ``,
        `Open the portal to add channels & manage your plan.`,
      ];

  const markup =
    creds?.username && creds.password
      ? approvedPortalKb({
          username: creds.username,
          password: creds.password,
          portalUrl: portal,
        })
      : kb([[{ text: "Open portal", url: portal }]]);

  await present(token, telegramId, lines.join("\n"), markup);
}

/** Payment not found / declined by admin. */
export async function notifyPaymentDeclined(
  token: string,
  telegramId: number,
  firstName?: string | null
): Promise<void> {
  const name = String(firstName || "").trim().split(/\s+/)[0] || "there";
  const text = [
    `Hi ${name},`,
    ``,
    `We reviewed your payment claim, but we could not confirm the transfer.`,
    ``,
    `If you already paid, reply here with the transaction ID / screenshot and the exact USDT amount.`,
    `Otherwise you can start a fresh checkout on the website.`,
    ``,
    `<code>${webBaseUrl()}</code>`,
  ].join("\n");
  await present(token, telegramId, text, kb([[{ text: "Open website", url: webBaseUrl() }]]));
}

async function showWebsiteHome(
  token: string,
  telegramId: number,
  botUsername: string,
  firstName?: string | null
): Promise<void> {
  const name = String(firstName || "").trim().split(/\s+/)[0] || "there";
  const portal = portalBaseUrl();
  let username = "";
  let password = "";
  try {
    const acc = await db.getCustomerAccount(telegramId);
    username = String(acc?.username || "").trim();
    password = String(acc?.password || "");
  } catch {
    /* ignore */
  }

  // Members only — login + portal + add channel
  if (username && password) {
    const lines = [
      `Hi ${name} 👋`,
      "",
      `🛡 <b>${brand.BRAND_NAME}</b>`,
      brand.RULE,
      `Your login:`,
      ``,
      `Username · <code>${username}</code>`,
      `Password · <code>${password}</code>`,
      `Portal · <code>${portal}</code>`,
      "",
      `Use the portal to add channels & manage your plan.`,
    ];
    await present(
      token,
      telegramId,
      lines.join("\n"),
      approvedPortalKb({ username, password, portalUrl: portal }, botUsername)
    );
    return;
  }

  // First-time / non-members — landing only
  const text = [
    `Hi ${name} 👋`,
    "",
    `🛡 <b>${brand.BRAND_NAME}</b>`,
    `<i>${brand.TAGLINE}</i>`,
    brand.RULE,
    `Plans and payment are on the <b>website</b>.`,
    `After approval we’ll message you here with access.`,
    "",
    `🌐 <code>${webBaseUrl()}</code>`,
  ].join("\n");
  await present(token, telegramId, text, guestKb());
}

/** Portal “Add channel” → /start addchannel — members only. */
async function showAddChannelGuide(
  token: string,
  telegramId: number,
  botUsername: string,
  firstName?: string | null
): Promise<void> {
  const name = String(firstName || "").trim().split(/\s+/)[0] || "there";
  const portal = portalBaseUrl();
  let username = "";
  let password = "";
  try {
    const acc = await db.getCustomerAccount(telegramId);
    username = String(acc?.username || "").trim();
    password = String(acc?.password || "");
  } catch {
    /* ignore */
  }

  // Non-members cannot add the bot to channels via this deep link
  if (!username || !password) {
    await present(
      token,
      telegramId,
      [
        `Hi ${name},`,
        "",
        `🛡 <b>${brand.BRAND_NAME}</b>`,
        brand.RULE,
        `Get access on the website first. After approval you’ll get login details here — then you can add channels.`,
        "",
        `🌐 <code>${webBaseUrl()}</code>`,
      ].join("\n"),
      guestKb()
    );
    return;
  }

  const lines = [
    `Hi ${name},`,
    "",
    brand.channelSetupHtml(),
    "",
    brand.RULE,
    `➕ <b>Then add me</b>`,
    `1. Tap the button below`,
    `2. Pick the channel`,
    `3. Leave <b>Post</b> + <b>Delete</b> ON → Add`,
    "",
    `I’ll detect it — then confirm in the portal.`,
    "",
    brand.RULE,
    `Your login (keep this):`,
    ``,
    `Username · <code>${username}</code>`,
    `Password · <code>${password}</code>`,
    `Portal · <code>${portal}</code>`,
  ];

  await present(
    token,
    telegramId,
    lines.join("\n"),
    kb([
      [{ text: "➕ Add bot to channel", url: addUrl(botUsername) }],
      [{ text: "Open portal", url: portal }],
      [
        { text: "Copy username", copy_text: { text: username } },
        { text: "Copy password", copy_text: { text: password } },
      ],
    ])
  );
}

/** After website “I’ve paid” → deep link Start — confirm DM channel is open (no portal yet). */
async function showCheckoutConnected(
  token: string,
  telegramId: number,
  _botUsername: string,
  firstName?: string | null,
  _orderRef?: string | null
): Promise<void> {
  const name = String(firstName || "").trim().split(/\s+/)[0] || "there";
  const text = [
    `Hi ${name},`,
    "",
    `✅ <b>You're connected.</b>`,
    "",
    `We’ll message you here after payment is verified — with your login details.`,
  ].join("\n");
  // Text only — no Open website button on checkout connect
  await present(token, telegramId, text);
}

export async function handlePrivateMessage(
  token: string,
  message: JsonObject,
  botUsername: string
): Promise<void> {
  const chat = message.chat || {};
  if (chat.type !== "private") return;

  const user = message.from || {};
  const telegramId = Number(user.id);
  const text = String(message.text || "").trim();
  const parts = text.split(/\s+/);
  const command = parts[0]?.startsWith("/")
    ? parts[0].toLowerCase().split("@", 1)[0]
    : "";
  const startPayload = command === "/start" && parts[1] ? parts[1].trim() : "";

  // Remember the user so approve DMs / tip fallbacks can reach them
  await session.ensure(telegramId, {
    username: user.username,
    firstName: user.first_name,
  });
  // Audience ledger: anyone who DMs us is recoverable via bot invite link later
  void db.markAudienceBotStarted(telegramId).catch(() => {});

  // Portal → Add channel: /start addchannel
  if (
    command === "/start" &&
    startPayload &&
    /^(addchannel|add_channel|addbot|verify)$/i.test(startPayload)
  ) {
    await showAddChannelGuide(token, telegramId, botUsername, user.first_name);
    return;
  }

  // Checkout deep link: /start ord_… or /start pay_…
  if (
    command === "/start" &&
    startPayload &&
    /^(ord_|pay_)/i.test(startPayload)
  ) {
    const orderRef = startPayload.replace(/^pay_/i, "ord_");
    // Link order → numeric chat id now so admin Approve is instant (no @username resolve)
    try {
      const order = await db.getWebOrder(orderRef);
      if (order && (order.status === "submitted" || order.status === "awaiting_payment")) {
        await db.setWebOrderTelegramId(orderRef, telegramId);
        await db.syncUserFromWebOrder(order, {
          telegramId,
          username: user.username ? String(user.username).toLowerCase() : null,
        });
      }
    } catch (linkErr: any) {
      console.warn("checkout Start link failed", linkErr?.message || linkErr);
    }
    await showCheckoutConnected(
      token,
      telegramId,
      botUsername,
      user.first_name,
      orderRef
    );
    return;
  }

  if (command === "/start" || command === "/home" || command === "/cancel" || !command) {
    await showWebsiteHome(token, telegramId, botUsername, user.first_name);
    return;
  }

  await showWebsiteHome(token, telegramId, botUsername, user.first_name);
}

export async function handleCallback(
  token: string,
  callback: JsonObject,
  botUsername: string
): Promise<void> {
  const data = String(callback.data || "").trim();
  const callbackId = String(callback.id);
  const user = callback.from || {};
  const telegramId = Number(user.id);

  const ack = (text?: string, alert = false) =>
    tg.answerCallbackQuery(token, callbackId, text, alert).catch(() => undefined);

  // Channel tip reveal — keep working
  if (data === "tip:view" || data.startsWith("tip:")) {
    await handleTipView(token, callback, callbackId, telegramId, data, ack);
    return;
  }

  // Old onboarding buttons (plans / profile / pay / home) → website
  await session.ensure(telegramId, {
    username: user.username,
    firstName: user.first_name,
  });

  if (data === "verify:channel") {
    await ack("Checking…");
    await verifyLatestChannel(token, telegramId, botUsername);
    return;
  }

  await ack("Use the website for plans & account");
  await showWebsiteHome(token, telegramId, botUsername, user.first_name);
}

/** Private tip view auto-closes after this many ms. */
/** Private Open tip popup auto-close. */
const EPHEMERAL_TIP_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function scheduleEphemeralClose(
  token: string,
  chatId: number,
  receiverUserId: number,
  ephemeralMessageId: number
) {
  const t = setTimeout(() => {
    void tg
      .deleteEphemeralMessage(token, chatId, receiverUserId, ephemeralMessageId)
      .catch((err: any) => console.warn("ephemeral auto-close failed", err?.message || err));
  }, EPHEMERAL_TIP_TTL_MS);
  t.unref?.();
}

function scheduleDmClose(token: string, chatId: number, messageId: number) {
  const t = setTimeout(() => {
    void tg
      .deleteMessage(token, chatId, messageId)
      .catch((err: any) => console.warn("tip dm auto-close failed", err?.message || err));
  }, EPHEMERAL_TIP_TTL_MS);
  t.unref?.();
}

/**
 * Tip reveal — callback_query_id ephemeral, then ack (clears Desktop Loading…).
 * Auto-closes the private tip after 24 hours.
 */
async function handleTipView(
  token: string,
  callback: JsonObject,
  callbackId: string,
  telegramId: number,
  data: string,
  ack: (text?: string, alert?: boolean) => Promise<unknown>
): Promise<void> {
  const msg = callback.message || {};
  const chatId = Number(msg.chat?.id || 0);
  const fromData = parseTipCallbackData(data);
  const messageId = fromData || Number(msg.message_id || 0);
  const t0 = Date.now();

  const stored = chatId && messageId ? await getTip(chatId, messageId) : null;
  const tipText = String(stored?.text || "");
  const entities = Array.isArray(stored?.entities) && stored!.entities!.length ? stored!.entities! : null;
  const html = String(stored?.html || "").trim() || null;
  const photoId = String(stored?.photoFileId || "").trim();
  const videoId = String(stored?.videoFileId || "").trim();
  const voiceId = String(stored?.voiceFileId || "").trim();
  const videoNoteId = String(stored?.videoNoteFileId || "").trim();
  const animationId = String(stored?.animationFileId || "").trim();
  const album = Array.isArray(stored?.album) ? stored!.album!.filter((a) => a?.fileId) : [];
  const hasMedia = Boolean(
    photoId || videoId || voiceId || videoNoteId || animationId || album.length
  );
  if (!tipText.trim() && !hasMedia) {
    await ack("Tip expired — ask admin to repost", true);
    return;
  }

  const ephCallback = { callback_query_id: callbackId };

  const captionFor = (max = 1024) => {
    if (!tipText) return { caption: undefined as string | undefined, caption_entities: undefined as any, parse_mode: undefined as string | undefined };
    const captionEntities =
      entities?.filter((e) => Number(e.offset) + Number(e.length) <= Math.min(tipText.length, max)) || null;
    return {
      caption: captionEntities ? tipText.slice(0, max) : html ? html.slice(0, max) : tipText.slice(0, max),
      caption_entities: captionEntities || undefined,
      parse_mode: !captionEntities && html ? "HTML" : undefined,
    };
  };

  const sendFormatted = async (toChat: string | number | null) => {
    const eph = toChat == null ? ephCallback : undefined;

    if (album.length > 1) {
      const media = album.slice(0, 10).map((item, i) => {
        const entry: {
          type: "photo" | "video";
          media: string;
          caption?: string;
          parse_mode?: string;
          caption_entities?: unknown[];
        } = { type: item.type, media: item.fileId };
        if (i === 0) {
          const cap = captionFor();
          if (cap.caption) {
            entry.caption = cap.caption;
            if (cap.caption_entities) entry.caption_entities = cap.caption_entities;
            else if (cap.parse_mode) entry.parse_mode = cap.parse_mode;
          } else if (item.caption) {
            entry.caption = item.caption.slice(0, 1024);
          }
        }
        return entry;
      });
      return tg.sendMediaGroup(token, toChat, media, {
        protect_content: true,
        ephemeral_message_parameters: eph,
      });
    }

    if (voiceId) {
      const cap = captionFor();
      return tg.sendVoice(token, toChat, voiceId, {
        caption: cap.caption,
        caption_entities: cap.caption_entities,
        parse_mode: cap.parse_mode,
        protect_content: true,
        ephemeral_message_parameters: eph,
      });
    }
    if (videoNoteId) {
      return tg.sendVideoNote(token, toChat, videoNoteId, {
        protect_content: true,
        ephemeral_message_parameters: eph,
      });
    }
    if (animationId) {
      const cap = captionFor();
      return tg.sendAnimation(token, toChat, animationId, {
        caption: cap.caption,
        caption_entities: cap.caption_entities,
        parse_mode: cap.parse_mode,
        protect_content: true,
        ephemeral_message_parameters: eph,
      });
    }
    if (videoId || (album.length === 1 && album[0].type === "video")) {
      const id = videoId || album[0].fileId;
      const cap = captionFor();
      return tg.sendVideo(token, toChat, id, {
        caption: cap.caption,
        caption_entities: cap.caption_entities,
        parse_mode: cap.parse_mode,
        protect_content: true,
        ephemeral_message_parameters: eph,
      });
    }
    if (photoId || (album.length === 1 && album[0].type === "photo")) {
      const id = photoId || album[0].fileId;
      const cap = captionFor();
      return tg.sendPhoto(token, toChat, id, {
        caption: cap.caption,
        caption_entities: cap.caption_entities,
        parse_mode: cap.parse_mode,
        protect_content: true,
        ephemeral_message_parameters: eph,
      });
    }

    // Exact duplicate: pass original entities (bold / links / custom emoji)
    if (entities) {
      return tg.sendMessage(token, toChat, tipText, {
        entities,
        protect_content: true,
        ephemeral_message_parameters: eph,
      });
    }
    if (html) {
      return tg.sendMessage(token, toChat, html, {
        parse_mode: "HTML",
        protect_content: true,
        ephemeral_message_parameters: eph,
      });
    }
    return tg.sendMessage(token, toChat, tipText, {
      protect_content: true,
      ephemeral_message_parameters: eph,
    });
  };

  const scheduleCloseFromSent = (sent: any, toChat: string | number | null) => {
    if (toChat == null) {
      const ephId = Number(sent?.ephemeral_message_id || 0);
      const receiverId = Number(sent?.receiver_user?.id || telegramId);
      if (chatId && ephId && receiverId) {
        scheduleEphemeralClose(token, chatId, receiverId, ephId);
      }
      return;
    }
    if (Array.isArray(sent)) {
      for (const m of sent) {
        const mid = Number(m?.message_id || 0);
        if (mid) scheduleDmClose(token, Number(toChat), mid);
      }
      return;
    }
    const dmMid = Number(sent?.message_id || 0);
    if (dmMid) scheduleDmClose(token, Number(toChat), dmMid);
  };

  try {
    const sent = await sendFormatted(null);
    scheduleCloseFromSent(sent, null);
    await tg.answerCallbackQuery(token, callbackId).catch((err) =>
      console.warn("tip:view ack after ephemeral failed", err?.message || err)
    );
    return;
  } catch (error: any) {
    console.warn("ephemeral tip failed", error?.message || error);
  }

  try {
    const sent = await sendFormatted(telegramId);
    scheduleCloseFromSent(sent, telegramId);
    await ack("Opened in private chat · closes in 24h");
    console.warn("tip:view dm fallback ok", { user: telegramId, ms: Date.now() - t0 });
  } catch (dmErr: any) {
    console.warn("tip DM fallback failed", dmErr?.message || dmErr);
    await ack("Open @Tg_Protection_agent → Start, then tap again", true);
  }
}

function rightsOk(member: JsonObject): [boolean, boolean, string] {
  const status = String(member.status || "");
  return [
    Boolean(member.can_post_messages) || status === "creator",
    Boolean(member.can_delete_messages) || status === "creator",
    status,
  ];
}

export async function verifyLatestChannel(
  token: string,
  telegramId: number,
  botUsername: string,
  options: {
    preferUsername?: string | null;
    preferChatId?: number | null;
    preferTitle?: string | null;
  } = {}
): Promise<boolean> {
  await session.ensure(telegramId);
  const channels = session.getBundle(telegramId).channels;
  let target =
    channels.find((channel) => channel.status === "pending") ||
    channels.find((channel) => channel.status !== "verified" && channel.status !== "paused") ||
    channels[0];

  if (options.preferUsername) {
    const preferred = options.preferUsername.toLowerCase();
    target =
      channels.find((channel) => String(channel.username || "").toLowerCase() === preferred) ||
      target;
  }
  if (!target && options.preferUsername) {
    target = { username: options.preferUsername.replace(/^@/, "").toLowerCase() };
  }
  if (!target) {
    await present(
      token,
      telegramId,
      "No channel on your account yet — open the portal, tap Add channel, then add me as admin.",
      memberKb(botUsername, portalBaseUrl())
    );
    return false;
  }

  let username = String(target.username || options.preferUsername || "")
    .replace(/^@/, "")
    .toLowerCase();
  let chatId: number | null = options.preferChatId || target.chat_id || null;
  let title: string | null = options.preferTitle || target.title || null;
  let hasProtectedContent = false;

  // Private slots have no public @username — user must add the bot first so we get chat_id.
  if (!chatId && username.startsWith("private_")) {
    await present(
      token,
      telegramId,
      [
        `🔒 <b>Private channel</b>`,
        `No public @username needed.`,
        ``,
        `1. Tap <b>Add me to your channel</b>`,
        `2. Pick your <b>private</b> channel`,
        `3. Enable <b>Post</b> + <b>Delete</b>`,
        ``,
        `We capture the real chat ID automatically. Then open the portal and tap Verify if needed.`,
      ].join("\n"),
      kb([[{ text: "➕ Add me to your private channel", url: addUrl(botUsername) }]])
    );
    return false;
  }

  try {
    const chat = await tg.getChat(token, chatId || `@${username}`);
    chatId = Number(chat.id);
    title = chat.title || title;
    username = String(chat.username || username || "").toLowerCase();
    hasProtectedContent = Boolean(chat.has_protected_content);
  } catch (error) {
    await present(token, telegramId, friendlyTgError(error), memberKb(botUsername, portalBaseUrl()));
    return false;
  }

  let botId = getBotId();
  if (botId == null) {
    const me = await tg.getMe(token);
    botId = Number(me.id);
  }

  let member: JsonObject;
  try {
    member = await tg.getChatMember(token, Number(chatId), botId);
  } catch (error) {
    await present(token, telegramId, friendlyTgError(error), memberKb(botUsername, portalBaseUrl()));
    return false;
  }

  const [canPost, canDelete, status] = rightsOk(member);
  if (status !== "administrator" && status !== "creator") {
    await present(
      token,
      telegramId,
      `Need admin on @${username}. Tap Add me — all toggles ON.`,
      kb([[{ text: "➕ Add me to your channel", url: addUrl(botUsername) }]])
    );
    return false;
  }
  if (!canPost || !canDelete) {
    await present(
      token,
      telegramId,
      `Need Post + Delete on @${username}. Fix rights, then add me again.`,
      kb([[{ text: "➕ Add me to your channel", url: addUrl(botUsername) }]])
    );
    return false;
  }

  if (!channels.some((channel) => String(channel.username || "").toLowerCase() === username)) {
    await session.addChannel(telegramId, username);
  }
  await session.markChannelVerified(telegramId, username, Number(chatId), title);

  const display =
    username && !username.startsWith("private_")
      ? `@${username}`
      : title || "Private channel";
  const lines = [
    `✅ <b>${display}</b> connected`,
    `Chat ID <code>${chatId}</code> locked · protection ON.`,
    "",
    `Manage plan & channels in the portal:`,
    `<code>${portalBaseUrl()}</code>`,
  ];
  if (!hasProtectedContent) {
    lines.push(
      "",
      `Tip: enable <b>Restrict Saving Content</b> in channel permissions for stronger copy protection.`
    );
  }
  await present(token, telegramId, lines.join("\n"), memberKb(botUsername, portalBaseUrl()));
  return true;
}

/**
 * Track every human join/leave on chats where the bot is admin.
 * Requires `chat_member` in allowed_updates (polling/webhook).
 */
export async function handleChatMember(
  _token: string,
  update: JsonObject,
  botId: number
): Promise<JsonObject> {
  const cm = update.chat_member || {};
  const chat = cm.chat || {};
  const chatType = String(chat.type || "");
  if (!["channel", "supergroup", "group"].includes(chatType)) {
    return { action: "ignored", reason: "bad_chat_type" };
  }

  const newMember = cm.new_chat_member || {};
  const person = newMember.user || {};
  const userId = Number(person.id || 0);
  if (!userId || userId === Number(botId)) {
    return { action: "ignored", reason: "bot_or_invalid" };
  }

  const chatId = Number(chat.id);
  if (!Number.isFinite(chatId)) return { action: "ignored", reason: "bad_chat" };

  let ownerTelegramId: number | null = null;
  try {
    const owned = await db.getChannelByChatId(chatId);
    if (owned?.telegram_id != null) ownerTelegramId = Number(owned.telegram_id);
  } catch {
    /* still store the member */
  }

  const status = String(newMember.status || "member");
  const present = ["member", "administrator", "creator", "restricted"].includes(status);
  try {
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
      ownerTelegramId,
      source: "chat_member",
      tags: present ? ["joined"] : ["left"],
    });
  } catch (err: any) {
    console.warn("audience upsert failed", err?.message || err);
    return { action: "error", reason: err?.message || "upsert_failed" };
  }

  return {
    action: present ? "joined" : "left",
    chat_id: chatId,
    user_id: userId,
    status,
  };
}

export async function handleMyChatMember(
  token: string,
  update: JsonObject,
  botId: number
): Promise<JsonObject> {
  const myChatMember = update.my_chat_member || {};
  const chat = myChatMember.chat || {};
  if (chat.type !== "channel") return { action: "ignored", reason: "not_channel" };

  const newMember = myChatMember.new_chat_member || {};
  const newUser = newMember.user || {};
  if (Number(newUser.id || 0) !== Number(botId)) {
    return { action: "ignored", reason: "not_about_bot" };
  }

  const status = newMember.status;
  if (status === "left" || status === "kicked") return { action: "ignored", reason: status };
  if (!["administrator", "member", "restricted"].includes(status)) {
    return { action: "ignored", reason: `status:${status}` };
  }

  const chatId = Number(chat.id);
  const username = chat.username as string | undefined;
  const title = chat.title || username || String(chatId);
  const botUsername = getBotUsername();

  if (await db.isChannelAllowed(chatId, username)) {
    const adder = myChatMember.from || {};
    const adderId = adder.id;
    if (adderId && status === "administrator") {
      const canPost = Boolean(newMember.can_post_messages);
      const canDelete = Boolean(newMember.can_delete_messages);
      if (canPost && canDelete) {
        await verifyLatestChannel(token, Number(adderId), botUsername, {
          preferUsername: username,
          preferChatId: chatId,
          preferTitle: title,
        });
      } else {
        try {
          await present(
            token,
            Number(adderId),
            `Added to ${username ? `@${username}` : title}, but Post/Delete is off. Turn them ON, then add me again.`,
            kb([[{ text: "➕ Add me to your channel", url: addUrl(botUsername) }]])
          );
        } catch {
          /* no DM yet */
        }
      }
    }
    return { action: "allowed", chat_id: chatId, username, title };
  }

  // Portal flow: adder has active plan + free slot → detect channel, await portal Confirm
  const adderId = Number(myChatMember.from?.id || 0);
  if (adderId > 0) {
    try {
      await session.refresh(adderId);
      await session.ensure(adderId);
      const bundle = session.getBundle(adderId);
      const already =
        bundle.channels.find((c) => Number(c.chat_id) === chatId) ||
        (username
          ? bundle.channels.find(
              (c) => String(c.username || "").toLowerCase() === username.toLowerCase()
            )
          : null);
      const usedSlots = bundle.channels.filter(
        (c) => c.status === "verified" || c.status === "detected" || c.status === "pending"
      ).length;
      const canClaim =
        Boolean(bundle.sub) &&
        (Boolean(already) || usedSlots < bundle.channelSlots.max);
      if (canClaim && status === "administrator") {
        const canPost = Boolean(newMember.can_post_messages);
        const canDelete = Boolean(newMember.can_delete_messages);
        if (!canPost || !canDelete) {
          await present(
            token,
            adderId,
            `Almost — turn <b>Post messages</b> and <b>Delete messages</b> ON, then add me again.`,
            kb([[{ text: "➕ Add bot to channel", url: addUrl(botUsername) }]])
          );
          return { action: "need_rights", chat_id: chatId, username, title };
        }
        await session.markChannelDetected(adderId, chatId, {
          username: username || null,
          title: title || null,
        });
        const label = username ? `@${username}` : title || "Channel";
        await present(
          token,
          adderId,
          [
            `✅ <b>${label}</b> detected`,
            ``,
            `Open the portal and tap <b>Confirm</b> to turn protection on.`,
          ].join("\n"),
          kb([[{ text: "Confirm in portal", url: portalBaseUrl() }]])
        );
        return {
          action: "detected_awaiting_confirm",
          chat_id: chatId,
          username,
          title,
          owner_telegram_id: adderId,
        };
      }
    } catch {
      // Fall through to leave path
    }
  }

  let left = false;
  let leaveError: string | null = null;
  try {
    await tg.leaveChat(token, chatId);
    left = true;
  } catch (error) {
    leaveError = String(error);
  }

  if (adderId) {
    try {
      await present(
        token,
        adderId,
        [
          `Left ${username ? `@${username}` : title} — no active approved plan for this channel.`,
          "",
          `Buy protection on the website, then add me again.`,
          `<code>${webBaseUrl()}</code>`,
        ].join("\n"),
        guestKb()
      );
    } catch {
      /* no DM yet */
    }
  }
  return {
    action: "left_unauthorized",
    chat_id: chatId,
    username,
    title,
    left,
    leave_error: leaveError,
  };
}
