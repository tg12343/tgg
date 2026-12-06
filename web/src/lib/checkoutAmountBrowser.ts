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
 * Trust Wallet–style payment URI:
 * tron:{address}?network=tron&token={USDT_CONTRACT}&amount={usdt}
 */
export function tronUsdtQrPayload(address: string, amountUsdt: string): string {
  const addr = address.trim();
  const amount = String(amountUsdt).trim();
  return `tron:${addr}?network=tron&token=${USDT_TRC20_CONTRACT}&amount=${amount}`;
}
