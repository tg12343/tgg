/** Keep in sync with src/brand.ts CHANNEL_SETUP_POINTS. */
export const CHANNEL_SETUP_POINTS = [
  "Prefer a fresh / empty channel",
  "Add seed (fake) members BEFORE the bot only — after the bot is in, add genuine people only",
  "Turn on channel protection (restrict saving, forwarding, screenshots)",
  "Only trusted admins — avoid random co-admins",
  "One invite link — if you create a new one, revoke the old",
  "Never share the protection bot or your portal login",
  "Give the bot Post messages + Delete messages (keep them ON)",
] as const;
