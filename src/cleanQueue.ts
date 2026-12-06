/**
 * In-process clean queue — Telegram ingest never waits on OpenAI.
 * Concurrency 4 is enough for ~100 channels @ 1 msg / 5–10 min.
 */
import { rewriteDraftDetailed } from "./ai.js";
import * as db from "./db.js";
import { buildEchoCaption, buildEchoHtml } from "./formatPost.js";
import { looksRisky } from "./policyScan.js";
import * as tg from "./tg.js";

export type CleanJob = {
  token: string;
  chat_id: number;
  message_id: number;
  text: string;
  photo_file_id?: string | null;
  has_photo?: boolean;
  has_caption?: boolean;
};

const CONCURRENCY = 4;
const queue: CleanJob[] = [];
let active = 0;
let failed = 0;
let processed = 0;

export function queueStats() {
  return {
    queue_depth: queue.length,
    queue_active: active,
    queue_failed: failed,
    queue_processed: processed,
  };
}

export function enqueueClean(job: CleanJob) {
  queue.push(job);
  pump();
}

function pump() {
  while (active < CONCURRENCY && queue.length) {
    const job = queue.shift()!;
    active += 1;
    void runJob(job).finally(() => {
      active -= 1;
      pump();
    });
  }
}

async function runJob(job: CleanJob) {
  const raw = (job.text || "").trim();
  if (!raw) return;
  if (!looksRisky(raw)) return;

  try {
    const profile = await db.getChannelProfile(job.chat_id);
    const opts = db.profileToRewriteOpts(profile);
    const result = await rewriteDraftDetailed(raw, opts);
    const asCaption = Boolean(job.has_photo && job.photo_file_id && (job.has_caption || raw));
    const post = asCaption ? buildEchoCaption(result.text) : buildEchoHtml(result.text);

    if (asCaption && job.photo_file_id) {
      await tg.sendPhoto(job.token, job.chat_id, job.photo_file_id, {
        caption: post,
        parse_mode: "HTML",
        protect_content: true,
      });
    } else {
      await tg.sendMessage(job.token, job.chat_id, post, {
        parse_mode: "HTML",
        protect_content: true,
      });
    }

    try {
      await tg.deleteMessage(job.token, job.chat_id, job.message_id);
    } catch {
      /* posted ok */
    }
    processed += 1;
  } catch (err: any) {
    failed += 1;
    console.warn("cleanQueue job failed", job.chat_id, job.message_id, err?.message || err);
  }
}
