/**
 * Local policy RAG — retrieve top chunks from data/policy-index.json
 */
import fs from "node:fs";
import path from "node:path";
import { env, ROOT } from "./config.js";

export type PolicyChunk = {
  id: string;
  source: string;
  text: string;
  embedding: number[];
};

type PolicyIndex = {
  version: number;
  model: string;
  built_at: string;
  chunks: PolicyChunk[];
};

const INDEX_PATH = path.join(ROOT, "data", "policy-index.json");

let cached: { at: number; index: PolicyIndex } | null = null;
const CACHE_MS = 24 * 60 * 60 * 1000;

export function ragEnabled(): boolean {
  if (!env("OPENAI_API_KEY")) return false;
  // Default OFF — embeddings add latency; rewrite rules cover strip policy
  return ["1", "true", "yes", "on"].includes(env("AI_RAG", "0").toLowerCase());
}

export function embeddingModel(): string {
  return env("OPENAI_EMBEDDING_MODEL", "text-embedding-3-small");
}

function loadIndex(force = false): PolicyIndex | null {
  if (!force && cached && Date.now() - cached.at < CACHE_MS) return cached.index;
  if (!fs.existsSync(INDEX_PATH)) return null;
  try {
    const index = JSON.parse(fs.readFileSync(INDEX_PATH, "utf8")) as PolicyIndex;
    if (!index?.chunks?.length) return null;
    cached = { at: Date.now(), index };
    return index;
  } catch {
    return null;
  }
}

export function policyIndexStatus() {
  const index = loadIndex();
  return {
    loaded: Boolean(index),
    path: INDEX_PATH,
    chunks: index?.chunks.length || 0,
    model: index?.model || null,
    built_at: index?.built_at || null,
  };
}

function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

async function embedQuery(text: string): Promise<number[]> {
  const key = env("OPENAI_API_KEY");
  const model = embeddingModel();
  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model, input: text }),
  });
  const body = (await res.json()) as {
    error?: { message?: string };
    data?: { embedding: number[] }[];
  };
  if (!res.ok) throw new Error(body.error?.message || `embeddings HTTP ${res.status}`);
  const vector = body.data?.[0]?.embedding;
  if (!vector?.length) throw new Error("empty embedding");
  return vector;
}

export type RetrieveResult = {
  context: string;
  hits: { id: string; source: string; score: number }[];
};

/** Top-k policy chunks for this draft. Empty if RAG off or index missing. */
export async function retrievePolicyContext(draft: string, k = 5): Promise<RetrieveResult> {
  if (!ragEnabled()) return { context: "", hits: [] };
  const index = loadIndex();
  if (!index) return { context: "", hits: [] };

  const query = (draft || "").trim().slice(0, 2000);
  if (!query) return { context: "", hits: [] };

  const vector = await embedQuery(query);
  const scored = index.chunks
    .map((chunk) => ({
      chunk,
      score: cosine(vector, chunk.embedding),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, k));

  const hits = scored.map((s) => ({
    id: s.chunk.id,
    source: s.chunk.source,
    score: Number(s.score.toFixed(4)),
  }));

  const context = scored
    .map((s, i) => `[${i + 1}] (${s.chunk.source})\n${s.chunk.text}`)
    .join("\n\n---\n\n")
    .slice(0, 4000);

  return { context, hits };
}

export function reloadPolicyIndex() {
  cached = null;
  return policyIndexStatus();
}
