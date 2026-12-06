import * as db from "../src/db.js";
import { getPaymentQr, warmPaymentQr } from "../src/paymentQr.js";

async function main() {
  const s = await db.getPaymentSettings(true);
  console.log({ address: s.trc20_address, network: s.network_label });
  await warmPaymentQr(s.trc20_address);
  const qr = await getPaymentQr(s.trc20_address);
  console.log("qr_cache:", qr.kind === "file_id" ? `file_id ${qr.fileId.slice(0, 16)}…` : `png ${qr.buffer.length} bytes`);
  console.log("OK — QR generated once; reused until wallet address changes in Supabase");
}

main().catch((e) => {
  console.error(e?.message || e);
  console.error("Run supabase/payment_settings.sql in Supabase SQL Editor first.");
  process.exit(1);
});
