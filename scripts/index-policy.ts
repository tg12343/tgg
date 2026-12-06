/**
 * Build local RAG index from policy/*.md → data/policy-index.json
 * Usage: npx tsx scripts/index-policy.ts
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(ROOT, ".env") });

const POLICY_DIR = path.join(ROOT, "policy");
const OUT_FILE = path.join(ROOT, "data", "policy-index.json");
const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 150;

function env(name: string, fallback = "") {
  return (process.env[name] || fallback).trim();
}

function listMarkdownFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) out.push(...listMarkdownFiles(full));
    else if (name.toLowerCase().endsWith(".md")) out.push(full);
  }
  return out;
}

function chunkText(text: string, source: string): { id: string; source: string; text: string }[] {
  const clean = text.replace(/\r\n/g, "\n").trim();
  if (!clean) return [];
  const chunks: { id: string; source: string; text: string }[] = [];
  let i = 0;
  let n = 0;
  while (i < clean.length) {
    const end = Math.min(clean.length, i + CHUNK_SIZE);
    let slice = clean.slice(i, end);
    if (end < clean.length) {
      const breakAt = Math.max(slice.lastIndexOf("\n\n"), slice.lastIndexOf("\n"), slice.lastIndexOf(". "));
      if (breakAt > CHUNK_SIZE * 0.4) slice = slice.slice(0, breakAt + 1);
    }
    const body = slice.trim();
    if (body.length > 40) {
      chunks.push({ id: `${source}#${n}`, source, text: body });
      n += 1;
    }
    if (end >= clean.length) break;
    i += Math.max(1, body.length - CHUNK_OVERLAP);
  }
  return chunks;
}

async function embedBatch(texts: string[], apiKey: string, model: string): Promise<number[][]> {
  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model, input: texts }),
  });
  const body = (await res.json()) as {
    error?: { message?: string };
    data?: { embedding: number[]; index: number }[];
  };
  if (!res.ok) throw new Error(body.error?.message || `embeddings HTTP ${res.status}`);
  const rows = [...(body.data || [])].sort((a, b) => a.index - b.index);
  return rows.map((r) => r.embedding);
}

async function main() {
  const apiKey = env("OPENAI_API_KEY");
  if (!apiKey) throw new Error("OPENAI_API_KEY missing in .env");
  const model = env("OPENAI_EMBEDDING_MODEL", "text-embedding-3-small");

  const files = listMarkdownFiles(POLICY_DIR);
  if (!files.length) throw new Error(`No markdown files in ${POLICY_DIR}`);

  const chunks: { id: string; source: string; text: string }[] = [];
  for (const file of files) {
    const rel = path.relative(ROOT, file);
    const raw = fs.readFileSync(file, "utf8");
    chunks.push(...chunkText(raw, rel));
  }
  console.log(`files=${files.length} chunks=${chunks.length} model=${model}`);

  const embeddings: number[][] = [];
  const batchSize = 32;
  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const vectors = await embedBatch(
      batch.map((c) => c.text),
      apiKey,
      model
    );
    embeddings.push(...vectors);
    console.log(`embedded ${Math.min(i + batchSize, chunks.length)}/${chunks.length}`);
  }

  const index = {
    version: 1,
    model,
    built_at: new Date().toISOString(),
    chunks: chunks.map((c, i) => ({
      id: c.id,
      source: c.source,
      text: c.text,
      embedding: embeddings[i],
    })),
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(index), "utf8");
  console.log(`wrote ${OUT_FILE} (${index.chunks.length} vectors)`);
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
