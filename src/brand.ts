/**
 * TG Protection — Telegram copy & branding (HTML parse_mode).
 * Sports / news / analysis only — no betting funnels.
 */

export const BRAND_NAME = "TG Protection";

/** Matches website tagline. */
export const TAGLINE = "Protect your channel. Stay online.";

/** Thin rule that reads clean in Telegram. */
export const RULE = "──────────────";

export const BOT_SHORT_DESCRIPTION =
  "🛡 Channel protection — buy on the website; this bot guards your posts.";

export const BOT_DESCRIPTION = [
  "TG Protection keeps your sports & news channels safe and on-brand.",
  "",
  "Buy your plan on the website. After approval we message you here with access — then you can add channels.",
].join("\n");

export const BOT_COMMANDS = [
  { command: "start", description: "Open the website" },
];

/** Same checklist in portal + /start addchannel (keep in sync with portal/src/lib/channelSetup.ts). */
export const CHANNEL_SETUP_POINTS = [
  "Prefer a fresh / empty channel",
  "Add seed (fake) members BEFORE the bot only — after the bot is in, add genuine people only",
  "Turn on channel protection (restrict saving, forwarding, screenshots)",
  "Only trusted admins — avoid random co-admins",
  "One invite link — if you create a new one, revoke the old",
  "Never share the protection bot or your portal login",
  "Give the bot Post messages + Delete messages (keep them ON)",
  "You stay owner — don’t make the bot the channel owner",
  "Author signature / sign messages: OFF (posts look like the channel)",
  "Discussion group: OFF unless you really need comments",
  "Set the channel username once — avoid renaming after go-live",
  "Private channels are usually safer than public",
  "We don’t wipe old history — protection applies to posts after connect",
] as const;

/** Compact HTML block for Telegram add-channel DM. */
export function channelSetupHtml(): string {
  const lines = CHANNEL_SETUP_POINTS.map((p, i) => `${i + 1}. ${p}`);
  return [`📋 <b>Before you add the bot</b>`, RULE, ...lines].join("\n");
}

/** Hero block shown on home / any chat. */
export function heroBanner(compact = false): string {
  if (compact) {
    return [`🛡 <b>${BRAND_NAME}</b>`, `<i>${TAGLINE}</i>`].join("\n");
  }
  return [
    `🛡 <b>${BRAND_NAME}</b>`,
    `<i>${TAGLINE}</i>`,
    RULE,
    "We help you keep it <b>safe</b>, <b>clean</b>, and <b>on-brand</b>.",
    "",
    "✨ You draft → we publish with your tagline → draft vanishes",
    "🔒 Less spam risk · consistent look · you stay in control",
    "🏟 Sports · news · analysis — no betting funnels",
  ].join("\n");
}

export function howItWorks(): string {
  return [
    "<b>How it works</b>",
    "1️⃣ Pick a plan (30 days)",
    "2️⃣ Connect your channel",
    "3️⃣ Post a short draft — we handle the rest",
  ].join("\n");
}

export function guestCta(): string {
  return [
    howItWorks(),
    "",
    "Ready? Tap <b>Get protection</b> and lock in your channel.",
  ].join("\n");
}

export function activeCta(): string {
  return "✍️ Drop a short draft in your channel — we format, stamp your tagline, and clear the draft.";
}

export function pausedCta(): string {
  return "⏸ Automation is paused on your channel. Ask support to resume, or check Status.";
}

export function expiredCta(): string {
  return "⌛ Your protection month ended. Renew now so your channel stays guarded.";
}

export function plansIntro(renew: boolean): string {
  if (renew) {
    return [
      `🛡 <b>Buy / renew</b>`,
      RULE,
      "Each plan is <b>30 days</b> of channel protection.",
      "Renew while active → time <b>extends</b> from your current end date.",
      "",
      "More channels = more coverage. Same clean workflow.",
    ].join("\n");
  }
  return [
    `🛡 <b>Choose your shield</b>`,
    RULE,
    "Pick how many channels you want under protection.",
    "Every plan includes <b>30 days</b> from approval:",
    "",
    "• Clean auto-publish with your tagline",
    "• Draft cleanup (keeps the channel tidy)",
    "• Status + renew anytime in this chat",
  ].join("\n");
}

export function paymentCaption(opts: {
  renew: boolean;
  channel?: string | null;
  planName: string;
  amount: number;
  network: string;
  address: string;
  currentEnd?: string | null;
}): string {
  const who = opts.channel ? `@${opts.channel}` : "your channels";
  return [
    opts.renew ? "💳 <b>Renewal — keep the shield on</b>" : "💳 <b>Activate protection</b>",
    `${who} · <b>${opts.planName}</b> · ₹${opts.amount} · 30 days`,
    opts.renew && opts.currentEnd
      ? `Current end ${opts.currentEnd} → extends +30 days after approval`
      : "Period starts when payment is approved",
    RULE,
    `Send <b>${opts.network}</b> (match ₹${opts.amount}) to:`,
    `<code>${opts.address}</code>`,
    "",
    "1. Scan QR or copy address",
    "2. Pay from your wallet",
    "3. Tap <b>I’ve paid</b> — we confirm & unlock",
  ].join("\n");
}

export function connectPrompt(username?: string | null): string {
  const isPrivate = !username || String(username).startsWith("private_");
  if (isPrivate) {
    return [
      "🔗 <b>Connect your private channel</b>",
      RULE,
      "No public @username needed.",
      "Add me as admin with <b>Post</b> + <b>Delete</b> ON — we capture the real chat ID automatically.",
      "Then finish in the user portal (Prepare slot → Add bot → Verify).",
    ].join("\n");
  }
  return [
    "🔗 <b>Connect your channel</b>",
    RULE,
    `Add me to <b>@${username}</b> with <b>Post</b> + <b>Delete</b> ON.`,
    "We lock the chat ID and turn protection on.",
  ].join("\n");
}

/** Default footer stamped on channel posts (override via ECHO_SUFFIX). */
export const DEFAULT_ECHO_SUFFIX = `\n\n🛡 ${BRAND_NAME}`;
export const DEFAULT_ECHO_MARKER = `🛡 ${BRAND_NAME}`;
