/**
 * Probe Phase 1 tables (channel_tips + app_settings).
 * DDL cannot be applied via the API key — print SQL if missing/denied.
 *
 * Usage: npx tsx scripts/ensure-phase1-sql.ts
 */
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import dotenv from "dotenv";
import { getClient, upsertTip, getTipRow, getAppSettings, upsertAppSettings } from "../src/db.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: resolve(root, ".env") });

async function probe(table: string) {
  const { error } = await getClient().from(table).select("*").limit(1);
  return error;
}

async function main() {
  const tipsErr = await probe("channel_tips");
  const settingsErr = await probe("app_settings");

  if (tipsErr || settingsErr) {
    console.error("Phase 1 tables missing or inaccessible:");
    if (tipsErr) console.error("  channel_tips:", tipsErr.code, tipsErr.message);
    if (settingsErr) console.error("  app_settings:", settingsErr.code, settingsErr.message);
    console.error("\nRun this SQL in Supabase → SQL Editor (as owner):\n");
    console.error(readFileSync(resolve(root, "supabase/phase1_foundation.sql"), "utf8"));
    process.exit(2);
  }

  const chatId = -1004314163896;
  const messageId = 1;
  await upsertTip(chatId, messageId, "ensure-phase1-ok", null);
  const tip = await getTipRow(chatId, messageId);
  const settings = await getAppSettings(true);
  await upsertAppSettings({ tip_teaser: settings.tip_teaser });
  const again = await getAppSettings(true);

  console.log("PHASE1_OK", {
    tip: Boolean(tip),
    tip_text: tip?.tip_text,
    tip_teaser: again.tip_teaser,
    tip_ttl_hours: again.tip_ttl_hours,
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
