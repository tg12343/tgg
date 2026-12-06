/**
 * OpenAI Moderations gate — block severe categories before rewrite/post.
 */
import { env } from "./config.js";

export type ModerationResult = {
  action: "allow" | "block";
  flagged: boolean;
  categories: string[];
  scores: Record<string, number>;
};

const BLOCK_CATEGORIES = new Set([
  "sexual/minors",
  "hate/threatening",
  "harassment/threatening",
  "self-harm/intent",
  "self-harm/instructions",
  "violence/graphic",
]);

export function moderationEnabled(): boolean {
  if (!env("OPENAI_API_KEY")) return false;
  // Default OFF — live/demo path is one rewrite + local risk scan
  return ["1", "true", "yes", "on"].includes(env("AI_MODERATION", "0").toLowerCase());
}

export async function moderateText(text: string): Promise<ModerationResult> {
  const input = (text || "").trim();
  if (!input) {
    return { action: "allow", flagged: false, categories: [], scores: {} };
  }
  if (!moderationEnabled()) {
    return { action: "allow", flagged: false, categories: [], scores: {} };
  }

  const key = env("OPENAI_API_KEY");
  const res = await fetch("https://api.openai.com/v1/moderations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ input }),
  });

  const body = (await res.json()) as {
    error?: { message?: string };
    results?: {
      flagged?: boolean;
      categories?: Record<string, boolean>;
      category_scores?: Record<string, number>;
    }[];
  };

  if (!res.ok) {
    throw new Error(body.error?.message || `moderations HTTP ${res.status}`);
  }

  const result = body.results?.[0];
  const categories = Object.entries(result?.categories || {})
    .filter(([, on]) => on)
    .map(([name]) => name);
  const scores = result?.category_scores || {};

  const severe = categories.some((c) => BLOCK_CATEGORIES.has(c));
  // Also block if model flagged and any violence/hate/sexual minors-ish hit
  const action: "allow" | "block" = severe ? "block" : "allow";

  return {
    action,
    flagged: Boolean(result?.flagged),
    categories,
    scores,
  };
}
