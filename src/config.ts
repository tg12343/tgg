import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envPath = path.join(root, ".env");
if (fs.existsSync(envPath)) dotenv.config({ path: envPath });
else dotenv.config();

export function env(name: string, fallback = ""): string {
  return (process.env[name] || fallback).trim();
}

export function botToken(): string {
  const token = env("TELEGRAM_BOT_TOKEN");
  if (!token || token.startsWith("123456789")) {
    throw new Error("Missing TELEGRAM_BOT_TOKEN in .env");
  }
  return token;
}

/** Join-tracker bot (public channels). Empty = tracker poller stays off. */
export function trackerBotToken(): string {
  return env("TRACKER_BOT_TOKEN");
}

export function telegramMode(): "polling" | "webhook" {
  return env("TELEGRAM_MODE", "polling").toLowerCase() === "webhook"
    ? "webhook"
    : "polling";
}

export function adminApiToken(): string {
  const t = env("ADMIN_API_TOKEN");
  if (!t) throw new Error("ADMIN_API_TOKEN missing in .env");
  return t;
}

export function sessionSecret(): string {
  return env("SESSION_SECRET") || adminApiToken();
}

/**
 * Shared secret between Vercel BFFs and Hostinger `/public/*` routes.
 * Browser never sees this — only Next server → API.
 */
export function bffSharedSecret(): string {
  return env("BFF_SHARED_SECRET");
}

export function echoEnabled(): boolean {
  return ["1", "true", "yes", "on"].includes(env("AUTO_ECHO", "1").toLowerCase());
}

export function echoSuffix(): string {
  return env("ECHO_SUFFIX", "\\n\\n🛡 Ind Protection").replace(/\\n/g, "\n");
}

export function echoMarker(): string {
  return env("ECHO_MARKER", "🛡 Ind Protection");
}

export function openaiApiKey(): string {
  return env("OPENAI_API_KEY");
}

/** Env fallback only — live wallet lives in Supabase `payment_settings`. */
export function paymentTrc20Address(): string {
  return env("PAYMENT_TRC20_ADDRESS", "TD5xYDiPo5gJyn69TXUbtrPFXghzXduLie");
}

export function paymentNetworkLabel(): string {
  return env("PAYMENT_NETWORK", "USDT · TRC20");
}

/** Env fallback QR; prefer db.getPaymentSettings().qr_url in bot/API. */
export function paymentQrUrl(): string {
  const custom = env("PAYMENT_QR_URL");
  if (custom) return custom;
  return `https://api.qrserver.com/v1/create-qr-code/?size=512x512&margin=12&data=${encodeURIComponent(paymentTrc20Address())}`;
}

export const PORT = Number(env("PORT", "8000")) || 8000;
export const ROOT = root;

/** User portal origin (separate app / subdomain). */
export function portalBaseUrl(): string {
  return env("PORTAL_BASE_URL", "https://tg7k2.tgprotection.com").replace(/\/$/, "");
}

/** Public landing / register site. */
export function webBaseUrl(): string {
  return env("WEB_BASE_URL", "https://tgprotection.com").replace(/\/$/, "");
}
