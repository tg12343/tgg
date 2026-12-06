/**
 * Force the button → ephemeral pipeline onto Ind Protection with sample text.
 * No AI — exact admin text stored for ephemeral reveal.
 * Usage: npx tsx scripts/force-ephemeral-test.ts
 */
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import {
  buildTipTeaserHtml,
  storeTip,
  tipRevealKeyboard,
  tipButtonLabel,
} from "../src/tipReveal.js";
import * as tg from "../src/tg.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: resolve(root, ".env") });

const CHAT_ID = -1004314163896;

const SAMPLE = `🔥 IND vs AUS — Live Update 🏏
India batting after losing 2 early wickets in Mumbai.
Kohli and Rahul trying to rebuild the innings.`;

async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN!;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN missing");

  const fullTip = SAMPLE;
  const teaser = await buildTipTeaserHtml(fullTip, CHAT_ID);
  console.log("button:", await tipButtonLabel(fullTip, CHAT_ID));
  console.log("teaser:", JSON.stringify(teaser));
  console.log("tip exact len=", fullTip.length);

  const sent = await tg.sendMessage(token, CHAT_ID, teaser, {
    parse_mode: "HTML",
    protect_content: true,
    reply_markup: await tipRevealKeyboard(fullTip, null, CHAT_ID),
  });
  const mid = Number(sent?.message_id || 0);
  await storeTip(CHAT_ID, mid, fullTip, null);
  if (mid) {
    try {
      await tg.editMessageReplyMarkup(
        token,
        CHAT_ID,
        mid,
        await tipRevealKeyboard(fullTip, mid, CHAT_ID)
      );
    } catch (e: any) {
      console.warn("keyboard mid-bind failed:", e?.message || e);
    }
  }
  console.log("posted message_id=", mid, "callback=tip:" + mid);
  console.log("OK — tap Open; ephemeral should match admin text exactly (no AI).");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
