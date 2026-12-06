import crypto from "node:crypto";
import { adminApiToken, sessionSecret } from "./config.js";
import * as db from "./db.js";

export const SESSION_TTL_SEC = 60 * 60 * 24 * 30;

export async function createOperator(username: string, password: string) {
  username = username.trim().toLowerCase();
  if (username.length < 3) throw new Error("username too short");
  if (password.length < 4) throw new Error("password too short");
  if (await db.getOperatorByUsername(username)) throw new Error("username already exists");
  return db.createOperator(username, password);
}

export async function authenticateOperator(username: string, password: string) {
  const row = await db.getOperatorByUsername(username.trim().toLowerCase());
  if (!row) return null;
  if (String(row.password || "") !== password) return null;
  return row;
}

export function issueSession(operator: { id: number; username: string }) {
  const payload = {
    oid: Number(operator.id),
    u: operator.username,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC,
  };
  const raw = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", sessionSecret()).update(raw).digest("hex");
  return `${raw}.${sig}`;
}

export function parseSession(token: string) {
  if (!token || !token.includes(".")) return null;
  const idx = token.lastIndexOf(".");
  const raw = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expect = crypto.createHmac("sha256", sessionSecret()).update(raw).digest("hex");
  if (expect.length !== sig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(expect), Buffer.from(sig))) return null;
  try {
    const payload = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    if (Number(payload.exp || 0) < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function requireAdmin(headers: { adminToken?: string | null; authorization?: string | null }) {
  const expected = adminApiToken();
  const x = headers.adminToken || "";
  if (
    x &&
    x.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(x), Buffer.from(expected))
  ) {
    return { kind: "machine" as const };
  }
  let session = "";
  const auth = headers.authorization || "";
  if (auth.toLowerCase().startsWith("bearer ")) session = auth.slice(7).trim();
  if (!session && x.includes(".")) session = x.trim();
  const payload = parseSession(session);
  if (payload) return { kind: "operator" as const, payload };
  const err: any = new Error("Unauthorized");
  err.status = 401;
  throw err;
}
