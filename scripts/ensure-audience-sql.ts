/**
 * Probe audience_members. DDL must be applied in Supabase SQL Editor.
 * Usage: npx tsx scripts/ensure-audience-sql.ts
 */
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import dotenv from "dotenv";
import { getClient, upsertAudienceMember, countAudienceByChat } from "../src/db.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: resolve(root, ".env") });

async function main() {
  const { error } = await getClient().from("audience_members").select("chat_id").limit(1);
  if (error) {
    console.error("audience_members missing or inaccessible:", error.code, error.message);
    console.error("\nRun this SQL in Supabase → SQL Editor:\n");
    console.error(readFileSync(resolve(root, "supabase/audience_members.sql"), "utf8"));
    process.exit(2);
  }

  await upsertAudienceMember({
    chatId: -1000000000001,
    userId: 1,
    username: "ensure_probe",
    firstName: "Ensure",
    status: "left",
    chatType: "channel",
    chatTitle: "probe",
    source: "ensure",
    tags: ["probe"],
  });
  await getClient()
    .from("audience_members")
    .delete()
    .eq("chat_id", -1000000000001)
    .eq("user_id", 1);

  const counts = await countAudienceByChat();
  console.log("AUDIENCE_OK", { chats: Object.keys(counts).length });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
