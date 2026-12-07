/** Official Tether USDT contract on Tron (TRC-20). */
export const USDT_TRC20_CONTRACT = "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t";

/** Browser-safe unique USDT amount (4 decimals). */
export function makeUniqueUsdtAmountBrowser(baseDollars: number): string {
  const base = Math.round(baseDollars);
  if (base <= 0) throw new Error("Invalid base amount");
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  const frac = (buf[0] % 9999) + 1;
  return (base + frac / 10000).toFixed(4);
}

/**
 * Bare Tron wallet for Copy / paste into Send → Receiving Account.
 * Strips tron: URI, query (?network=&token=&amount=), whitespace.
 */
export function bareTronAddress(raw: string): string {
  let s = String(raw || "").trim();
  if (!s) return "";
  // tron:Txxx?...  or  Txxx?...
  const q = s.indexOf("?");
  if (q >= 0) s = s.slice(0, q);
  s = s.replace(/^tron:/i, "").trim();
  // Prefer canonical base58 address (T…)
  const m = s.match(/T[1-9A-HJ-NP-Za-km-z]{33}/);
  return m ? m[0] : s;
}

/**
 * Trust Wallet–style payment URI (QR only — never put this in clipboard for Copy):
 * tron:{address}?network=tron&token={USDT_CONTRACT}&amount={usdt}
 */
export function tronUsdtQrPayload(address: string, amountUsdt: string): string {
  const addr = bareTronAddress(address);
  const amount = String(amountUsdt).trim();
  return `tron:${addr}?network=tron&token=${USDT_TRC20_CONTRACT}&amount=${amount}`;
}
