import { trackerBotToken } from "../config.js";
import * as tg from "../tg.js";
import { handleTrackerUpdate } from "./handle.js";

export const trackerStatus: Record<string, unknown> = {
  enabled: false,
  running: false,
  username: null,
  bot_id: null,
  last_error: null,
  updates_seen: 0,
  joins: 0,
  leaves: 0,
  channels: 0,
};

let abort: AbortController | null = null;
let botId = 0;

const ALLOWED = ["message", "my_chat_member", "chat_member"];

export async function startTracker() {
  const token = trackerBotToken();
  if (!token || token.startsWith("123456789")) {
    trackerStatus.enabled = false;
    trackerStatus.running = false;
    trackerStatus.last_error = "TRACKER_BOT_TOKEN not set";
    console.log("Join tracker off (no TRACKER_BOT_TOKEN)");
    return;
  }
  trackerStatus.enabled = true;
  abort = new AbortController();
  void loop(abort.signal, token);
}

export function stopTracker() {
  abort?.abort();
  abort = null;
  trackerStatus.running = false;
}

async function loop(signal: AbortSignal, initialToken: string) {
  trackerStatus.running = true;
  let offset: number | undefined;
  let token = initialToken;

  while (!signal.aborted) {
    try {
      token = trackerBotToken();
      const me = await tg.getMe(token);
      botId = Number(me.id);
      trackerStatus.bot_id = botId;
      trackerStatus.username = me.username || null;
      await tg.deleteWebhook(token, false);
      trackerStatus.last_error = null;
      break;
    } catch (err: any) {
      trackerStatus.last_error = `boot: ${err?.message || err}`;
      console.warn("tracker boot failed", trackerStatus.last_error);
      await new Promise((r) => setTimeout(r, 4000));
    }
  }

  if (signal.aborted) {
    trackerStatus.running = false;
    return;
  }

  console.log(`Join tracker polling @${trackerStatus.username}`);

  while (!signal.aborted) {
    try {
      token = trackerBotToken();
      const updates = await tg.getUpdates(token, offset, 25, ALLOWED);
      for (const u of updates) {
        offset = Number(u.update_id) + 1;
        trackerStatus.updates_seen = Number(trackerStatus.updates_seen || 0) + 1;
        try {
          const result = await handleTrackerUpdate(token, u, botId);
          if (result?.action === "joined") {
            trackerStatus.joins = Number(trackerStatus.joins || 0) + 1;
          } else if (result?.action === "left") {
            trackerStatus.leaves = Number(trackerStatus.leaves || 0) + 1;
          } else if (result?.action === "channel_active") {
            trackerStatus.channels = Number(trackerStatus.channels || 0) + 1;
          }
        } catch (err: any) {
          trackerStatus.last_error = String(err?.message || err);
          console.warn("tracker update failed", trackerStatus.last_error);
        }
      }
    } catch (err: any) {
      if (signal.aborted) break;
      trackerStatus.last_error = String(err?.message || err);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  trackerStatus.running = false;
}
