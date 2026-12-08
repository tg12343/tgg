/**
 * Live test: tip wrap on Ind Protection → 1 min expiry → sweep → must be gone.
 *
 *   TIP_TTL_MS=60000 npx tsx scripts/test-tip-ttl.ts
 */
process.env.TIP_TTL_MS ||= "60000";

const IND_PROTECTION = -1004314163896;
const ttlMs = Number(process.env.TIP_TTL_MS);
const WAIT_MS = ttlMs + 15_000;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const { botToken } = await import("../src/config.js");
  const db = await import("../src/db.js");
  const { sweepExpiredChannelTips } = await import("../src/poller.js");
  const { storeTipPayload, tipRevealKeyboard } = await import("../src/tipReveal.js");
  const { resolveTipStickerFileId } = await import("../src/tipStickers.js");
  const tg = await import("../src/tg.js");

  const token = botToken();
  await db.initDb();

  const tipText = `TTL TEST ${new Date().toISOString()} — auto-delete ~${Math.round(ttlMs / 1000)}s`;
  console.log("1) Posting tip wrap to Ind Protection", IND_PROTECTION);
  console.log("   TIP_TTL_MS=", ttlMs);

  const tipKb = await tipRevealKeyboard(tipText, null, IND_PROTECTION);
  const { scenario, fileId } = await resolveTipStickerFileId(token, tipText);
  console.log("   scenario", scenario, "hasSticker", Boolean(fileId));

  const sent = fileId
    ? await tg.sendSticker(token, IND_PROTECTION, fileId, {
        protect_content: true,
        reply_markup: tipKb,
      })
    : await tg.sendMessage(token, IND_PROTECTION, `🔐 ${tipText}`, {
        protect_content: true,
        reply_markup: tipKb,
      });

  const mid = Number(sent?.message_id || 0);
  if (!mid) throw new Error("No message_id from Telegram");
  console.log("   message_id", mid);

  await storeTipPayload(IND_PROTECTION, mid, { text: tipText });
  const ttlCheck = await db.tipTtlMs();
  console.log(
    "2) Stored tip; tipTtlMs=",
    ttlCheck,
    "expires ~",
    new Date(Date.now() + ttlCheck).toISOString()
  );

  async function messageStillThere(messageId: number): Promise<boolean> {
    try {
      await tg.editMessageReplyMarkup(token, IND_PROTECTION, messageId, {
        inline_keyboard: [[{ text: "ttl-probe", callback_data: "noop" }]],
      });
      return true;
    } catch (err: any) {
      const msg = String(err?.message || err).toLowerCase();
      if (msg.includes("message is not modified")) return true;
      if (
        msg.includes("not found") ||
        msg.includes("can't be edited") ||
        msg.includes("message to edit")
      ) {
        return false;
      }
      console.warn("   probe ambiguous:", msg);
      return true;
    }
  }

  const still1 = await messageStillThere(mid);
  console.log("3) Present right after post?", still1);
  if (!still1) throw new Error("Message vanished immediately — abort");

  console.log(`4) Waiting ${WAIT_MS}ms for expiry…`);
  await sleep(WAIT_MS);

  console.log("5) Running sweepExpiredChannelTips…");
  const result = await sweepExpiredChannelTips(token);
  console.log("   sweep", result);

  const still2 = await messageStillThere(mid);
  const row = await db.getTipRow(IND_PROTECTION, mid).catch(() => null);
  console.log("6) After sweep — still in channel?", still2);
  console.log("   channel_tips row?", row ? "still present" : "gone");

  if (still2) {
    console.error("\nFAIL: tip wrap still in channel after 1min TTL + sweep");
    process.exit(1);
  }
  console.log("\nPASS: 1-minute tip expiry delete works on Ind Protection");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
