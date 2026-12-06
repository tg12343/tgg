/** Shared bot identity — set once at boot, read without Telegram round-trips. */

let botId: number | null = null;
let botUsername = "Tg_Protection_agent";
let botName = "Ind Protection";

export function setBotIdentity(id: number, username?: string | null, name?: string | null) {
  botId = id;
  if (username) botUsername = username;
  if (name) botName = name;
}

export function getBotId() {
  return botId;
}

export function getBotUsername() {
  return botUsername;
}

export function getBotSnapshot() {
  return { id: botId, username: botUsername, name: botName };
}
