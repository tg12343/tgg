/**
 * Simple in-memory sliding-window rate limit (per server instance).
 */

type Bucket = { times: number[] };

const store = new Map<string, Bucket>();

function prune(times: number[], windowMs: number, now: number): number[] {
  return times.filter((t) => now - t < windowMs);
}

export function rateLimit(
  key: string,
  opts: { limit: number; windowMs: number }
): { ok: true } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  const bucket = store.get(key) || { times: [] };
  bucket.times = prune(bucket.times, opts.windowMs, now);

  if (bucket.times.length >= opts.limit) {
    const oldest = bucket.times[0]!;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + opts.windowMs - now) / 1000));
    store.set(key, bucket);
    return { ok: false, retryAfterSec };
  }

  bucket.times.push(now);
  store.set(key, bucket);
  return { ok: true };
}

export function clientIpFromExpress(req: {
  headers: Record<string, unknown>;
  ip?: string;
}): string {
  const xf = String(req.headers["x-forwarded-for"] || "");
  if (xf) {
    const first = xf.split(",")[0]?.trim();
    if (first) return first;
  }
  const real = String(req.headers["x-real-ip"] || "").trim();
  if (real) return real;
  if (req.ip) return req.ip;
  return "unknown";
}
