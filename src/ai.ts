/**
 * Live clean pipeline (demo = live): one fast rewrite → local risk strip.
 * Optional moderation / RAG stay off by default (AI_MODERATION / AI_RAG).
 */
import { env } from "./config.js";
import { moderateText, moderationEnabled } from "./moderation.js";
import { looksRisky, riskHits } from "./policyScan.js";
import { ragEnabled, retrievePolicyContext } from "./policyRag.js";

export type RewriteOpts = {
  persona?: string;
  rules?: string;
  tagline?: string;
};

/** Kept for poller compatibility. */
export class PolicyBlockedError extends Error {
  reasons: string[];
  constructor(message: string, reasons: string[] = []) {
    super(message);
    this.name = "PolicyBlockedError";
    this.reasons = reasons;
  }
}

export function aiEnabled(): boolean {
  if (!env("OPENAI_API_KEY")) return false;
  return ["1", "true", "yes", "on"].includes(env("AI_REWRITE", "1").toLowerCase());
}

export function openaiModel(): string {
  return env("OPENAI_MODEL", "gpt-6-luna");
}

/** none = fastest for Luna rewrite; override with AI_REASONING_EFFORT */
export function reasoningEffort(): string {
  return env("AI_REASONING_EFFORT", "none").toLowerCase() || "none";
}

/** Optional: "fast" (higher $) | "flex" (cheaper/slower) | "" auto */
export function openaiServiceTier(): string {
  return env("AI_SERVICE_TIER", "").toLowerCase();
}

function defaultPersona(): string {
  return env(
    "AI_PERSONA",
    "You lightly edit Telegram sports channel drafts. Stay almost identical to the admin."
  );
}

function defaultRules(): string {
  return env(
    "AI_RULES",
    [
      "Light edit only — never refuse; always return a usable post.",
      "PRESERVE: same language AND same script (Hinglish Roman stays Roman; Devanagari stays Devanagari). NEVER translate. NEVER rewrite into literary/formal Hindi or BBC English.",
      "PRESERVE: line count almost equal to the draft (10 lines → ~10 lines). Same order, same keywords, same emojis, same signatures/taglines.",
      "PRESERVE: all links/URLs exactly as given — do not remove or rewrite links.",
      "CHANGE ONLY: replace or drop clear betting/scam words (odds, jackpot, khao bindas, rate hai, 87p, deposit, VIP tipster, promo codes, APK funnels). Prefer short synonyms; do not rewrite whole paragraphs.",
      "Do not invent facts. Do not compress a long draft into 2–3 lines.",
      "Telegram HTML <b> only if draft already used bold/*bold*. No *asterisks*. Output final post only — no preamble.",
    ].join(" ")
  );
}

function defaultTagline(): string {
  return env("AI_TAGLINE", "").trim();
}

export type RewriteMeta = {
  text: string;
  ragHits: number;
  moderated: boolean;
  sanitized: boolean;
  scrubbed: boolean;
  risk_hits: string[];
  ms?: number;
};

async function callRewrite(
  key: string,
  model: string,
  system: string,
  userText: string
): Promise<string> {
  const body: Record<string, unknown> = {
    model,
    reasoning_effort: reasoningEffort(),
    max_completion_tokens: 1200,
    messages: [
      { role: "system", content: system },
      { role: "user", content: userText },
    ],
  };
  const tier = openaiServiceTier();
  if (tier === "fast" || tier === "flex" || tier === "auto") {
    body.service_tier = tier;
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  });

  const json = (await res.json()) as {
    error?: { message?: string };
    choices?: { message?: { content?: string } }[];
  };

  if (!res.ok) {
    throw new Error(json.error?.message || `OpenAI HTTP ${res.status}`);
  }

  let out = (json.choices?.[0]?.message?.content || "").trim();
  if (/^BLOCK:\s*policy risk/i.test(out)) out = "";
  return out;
}

function buildSystem(
  persona: string,
  rules: string,
  tagline: string,
  flaggedHint: string,
  policyContext: string
) {
  return [
    persona,
    rules,
    tagline ? `End with: ${tagline}` : "",
    flaggedHint,
    policyContext ? `POLICY:\n${policyContext}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** Word-level scrub — keep structure/length; never crush to a stub. */
function localScrub(text: string): string {
  return text
    .split("\n")
    .map((line) => {
      if (!line.trim()) return line;
      if (!looksRisky(line)) return line;
      return line
        .replace(/\bjackpot\b/gi, "big moment")
        .replace(/\bkhao\s*bindas\b/gi, "go strong")
        .replace(/\bbindas\b/gi, "strong")
        .replace(/\brate\s*hai\b/gi, "key phase")
        .replace(/\blimit\s*(?:loss|hai)\b/gi, "stay sharp")
        .replace(/\b(?:odds?|bookie|bookmaker|casino|satta)\b/gi, "update")
        .replace(/\b(?:sure\s*shot|locked\s*odds)\b/gi, "watch closely")
        .replace(/\b(?:free\s*bet|risk[-\s]?free|matched\s*deposit)\b/gi, "note")
        .replace(/\b(?:promo\s*code|referral\s*code|vip\s*(?:group|tips?|signals?))\b/gi, "")
        .replace(/\b\d{2,3}\s*p\b/gi, "")
        .replace(/\s{2,}/g, " ")
        .trimEnd();
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function rewriteDraft(draft: string, opts: RewriteOpts = {}): Promise<string> {
  const result = await rewriteDraftDetailed(draft, opts);
  return result.text;
}

export async function rewriteDraftDetailed(
  draft: string,
  opts: RewriteOpts = {}
): Promise<RewriteMeta> {
  const t0 = Date.now();
  const text = (draft || "").trim().slice(0, 2500);
  if (!text) {
    return { text, ragHits: 0, moderated: false, sanitized: false, scrubbed: false, risk_hits: [], ms: 0 };
  }
  if (!aiEnabled()) {
    return {
      text,
      ragHits: 0,
      moderated: false,
      sanitized: false,
      scrubbed: false,
      risk_hits: riskHits(text),
      ms: Date.now() - t0,
    };
  }

  const key = env("OPENAI_API_KEY");
  const model = openaiModel();
  const persona = (opts.persona || defaultPersona()).trim();
  const rules = (opts.rules || defaultRules()).trim();
  const tagline = (opts.tagline || defaultTagline()).trim();

  let moderated = false;
  let flaggedHint = "";
  let policyContext = "";
  let ragHits = 0;

  const wantMod = moderationEnabled();
  const wantRag = ragEnabled();
  if (wantMod || wantRag) {
    const [modResult, ragResult] = await Promise.all([
      wantMod
        ? moderateText(text).catch((err: any) => {
            console.warn("moderation failed", err?.message || err);
            return null;
          })
        : Promise.resolve(null),
      wantRag
        ? retrievePolicyContext(text, 3).catch((err: any) => {
            console.warn("policy RAG retrieve failed", err?.message || err);
            return null;
          })
        : Promise.resolve(null),
    ]);

    if (modResult) {
      moderated = true;
      if (modResult.flagged || modResult.action === "block" || modResult.categories.length) {
        flaggedHint = `Flagged (${modResult.categories.join(", ") || "flagged"}). Strip risky language.`;
      }
    }
    if (ragResult) {
      policyContext = ragResult.context;
      ragHits = ragResult.hits.length;
    }
  }

  const system = buildSystem(persona, rules, tagline, flaggedHint, policyContext);
  let out = await callRewrite(key, model, system, text);
  if (!out) throw new Error("AI returned empty rewrite");

  let scrubbed = false;
  let final = out;
  if (looksRisky(final)) {
    scrubbed = true;
    final = localScrub(final);
  }

  return {
    text: final,
    ragHits,
    moderated,
    sanitized: final !== text,
    scrubbed,
    risk_hits: riskHits(final),
    ms: Date.now() - t0,
  };
}

/** Admin API preview — same live path. */
export async function previewRewrite(draft: string) {
  const input = (draft || "").trim();
  if (!input) throw new Error("draft required");
  const before_risk = riskHits(input);
  const result = await rewriteDraftDetailed(input);
  return {
    ok: true,
    model: openaiModel(),
    reasoning_effort: reasoningEffort(),
    service_tier: openaiServiceTier() || "auto",
    before: input,
    after: result.text,
    before_risk,
    after_risk: result.risk_hits,
    rag_hits: result.ragHits,
    moderated: result.moderated,
    sanitized: result.sanitized,
    scrubbed: result.scrubbed,
    ms: result.ms,
  };
}
