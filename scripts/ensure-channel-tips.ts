/**
 * Probe / create channel_tips via upsert smoke test.
 * DDL must be applied in Supabase SQL Editor if missing (see supabase/channel_tips.sql).
 */
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import dotenv from "dotenv";
import { getClient, upsertTip, getTipRow } from "../src/db.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: resolve(root, ".env") });

async function main() {
  const { error } = await getClient().from("channel_tips").select("chat_id").limit(1);
  if (error) {
    console.error("channel_tips missing or inaccessible:", error.code, error.message);
    console.error("\nRun this SQL in Supabase → SQL Editor:\n");
    console.error(readFileSync(resolve(root, "supabase/phase1_foundation.sql"), "utf8"));
    process.exit(2);
  }
  const chatId = -1004314163896;
  const messageId = 1;
  await upsertTip(chatId, messageId, "ensure-ok", null);
  const row = await getTipRow(chatId, messageId);
  console.log("TABLE_OK", Boolean(row), row?.tip_text);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
