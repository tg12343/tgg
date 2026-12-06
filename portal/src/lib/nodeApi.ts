const API_BASE = (process.env.API_BASE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const ADMIN_TOKEN = (process.env.ADMIN_API_TOKEN || "").trim();
const BFF_SECRET = (process.env.BFF_SHARED_SECRET || "").trim();

/** Public Hostinger routes (login / checkout) — BFF secret, no admin token. */
export async function callPublic(path: string, init: RequestInit = {}) {
  if (!BFF_SECRET && process.env.NODE_ENV === "production") {
    throw new Error("BFF_SHARED_SECRET missing in portal env");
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
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || "Bad response" };
  }
  return { ...data, status: res.status, ok: Boolean(data.ok) && res.ok };
}

/** Authenticated server-to-server calls (portal channel ops + profile). */
export async function callNode(path: string, init: RequestInit = {}) {
  if (!ADMIN_TOKEN) throw new Error("ADMIN_API_TOKEN missing in portal env");
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Admin-Token": ADMIN_TOKEN,
      Authorization: `Bearer ${ADMIN_TOKEN}`,
      ...(init.headers || {}),
    },
    cache: "no-store",
  });
  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { detail: text || "Bad response" };
  }
  if (!res.ok) throw new Error(data.detail || data.error || `HTTP ${res.status}`);
  return data;
}
