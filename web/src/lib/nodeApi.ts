const API_BASE = (process.env.API_BASE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const BFF_SECRET = (process.env.BFF_SHARED_SECRET || "").trim();

/** Server-only call to Hostinger public API (no Supabase on Vercel). */
export async function callPublic(path: string, init: RequestInit = {}) {
  if (!BFF_SECRET && process.env.NODE_ENV === "production") {
    throw new Error("BFF_SHARED_SECRET missing in web env");
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(BFF_SECRET ? { "X-BFF-Secret": BFF_SECRET } : {}),
      ...(init.headers || {}),
    },
    cache: "no-store",
  });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || "Bad response" };
  }
  return { ok: res.ok, status: res.status, data, headers: res.headers };
}
