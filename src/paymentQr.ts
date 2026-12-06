import fs from "node:fs";
import path from "node:path";
import QRCode from "qrcode";
import { ROOT } from "./config.js";

type QrCache = { address: string; fileId?: string };

const DIR = path.join(ROOT, "data");
const META = path.join(DIR, "payment-qr.json");
const PNG = path.join(DIR, "payment-qr.png");

function readMeta(): QrCache | null {
  try {
    return JSON.parse(fs.readFileSync(META, "utf8")) as QrCache;
  } catch {
    return null;
  }
}

function writeMeta(meta: QrCache) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(META, JSON.stringify(meta), "utf8");
}

/**
 * One-time QR for the current wallet.
 * - Same address → reuse Telegram file_id (instant) or on-disk PNG
 * - Address change → regenerate once, then reuse
 */
export async function getPaymentQr(
  address: string
): Promise<{ kind: "file_id"; fileId: string } | { kind: "buffer"; buffer: Buffer }> {
  const addr = address.trim();
  const meta = readMeta();

  if (meta?.address === addr && meta.fileId) {
    return { kind: "file_id", fileId: meta.fileId };
  }

  if (meta?.address === addr && fs.existsSync(PNG)) {
    return { kind: "buffer", buffer: fs.readFileSync(PNG) };
  }

  const buffer = await QRCode.toBuffer(addr, {
    type: "png",
    width: 512,
    margin: 2,
    errorCorrectionLevel: "M",
  });
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(PNG, buffer);
  writeMeta({ address: addr });
  return { kind: "buffer", buffer };
}

export function rememberQrFileId(address: string, fileId: string) {
  const addr = address.trim();
  const prev = readMeta();
  writeMeta({
    address: addr,
    fileId,
    ...(prev?.address === addr ? {} : {}),
  });
}

/** Pre-build PNG at boot so first customer payment is fast. */
export async function warmPaymentQr(address: string) {
  try {
    await getPaymentQr(address);
  } catch (err) {
    console.warn("QR warm failed", (err as any)?.message || err);
  }
}
