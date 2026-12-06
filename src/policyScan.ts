/**
 * Lightweight keyword scan — betting/scam leftovers + Indian tipster / online-book Hinglish.
 */
const RISK_RE =
  /(?:\b(?:odds?|betting|bets?|bookie|bookmaker|casino|gambling|satta|aviator|crash\s*game|sure\s*shot|locked\s*odds|vip\s*(?:group|tips?|signals?)|promo\s*code|deposit|withdraw(?:al)?|upi\s*deposit|guaranteed\s*returns?|prediction\s*market|mirror\s*site|dm\s*["']?vip|free\s*bet|risk[-\s]?free|matched\s*deposit|download\s*(?:apk|app)|referral\s*code|won\s*[₹$€]?\s*\d+|jackpot|khao\s*bindas|bindas|rate\s*hai|entry\s*kro|limit\s*(?:loss|hai)|\d{2,3}\s*p)\b|will\s*win\.{2,}|\bonline\s*book\b|\blotus\s*book\b|\bbonus\s+on\s+(?:new\s+)?id\b|\bevery\s+refill\b|\bminimum\s+id\b|\bnew\s+id\b|\brefill\b|wa\.link\/|lotus\d*\.club)/i;

export function riskHits(text: string): string[] {
  const t = text || "";
  if (!t.trim()) return [];
  const hits: string[] = [];
  const re = new RegExp(RISK_RE.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const w = m[0].toLowerCase();
    if (!hits.includes(w)) hits.push(w);
    if (hits.length >= 8) break;
  }
  return hits;
}

export function looksRisky(text: string): boolean {
  return riskHits(text).length > 0;
}
