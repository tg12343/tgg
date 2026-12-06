import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(root, ".env") });

const url = (process.env.SUPABASE_URL || "").trim();
const key = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
if (!url || !key) {
  console.error("Missing SUPABASE_URL / SUPABASE_SECRET_KEY");
  process.exit(1);
}

const sb = createClient(url, key);

async function clear(table, column) {
  const { error, count } = await sb.from(table).delete({ count: "exact" }).not(column, "is", null);
  if (error) throw new Error(`${table}: ${error.message}`);
  console.log(`cleared ${table} ≈${count ?? "?"}`);
}

async function countOf(table) {
  const { count, error } = await sb.from(table).select("*", { count: "exact", head: true });
  if (error) throw new Error(`${table} count: ${error.message}`);
  return count ?? 0;
}

async function main() {
  // child tables first, then users
  await clear("channel_tips", "chat_id");
  try {
    await clear("audience_members", "user_id");
  } catch (e) {
    console.warn("audience_members skip:", e.message || e);
  }
  await clear("customer_accounts", "telegram_id");
  await clear("web_orders", "public_id");
  await clear("users", "telegram_id");

  for (const t of [
    "channel_tips",
    "audience_members",
    "customer_accounts",
    "web_orders",
    "users",
  ]) {
    try {
      console.log(`left ${t}:`, await countOf(t));
    } catch (e) {
      console.warn(`left ${t}: n/a`, e.message || e);
    }
  }
  console.log("kept operators:", await countOf("operators"));
  console.log("kept payment_settings:", await countOf("payment_settings"));
  console.log("kept app_settings:", await countOf("app_settings"));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
