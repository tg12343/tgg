import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));

function loadEnv() {
  const file = path.join(root, ".env");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("=");
    const k = t.slice(0, i).trim();
    const v = t.slice(i + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[k]) process.env[k] = v;
  }
}

loadEnv();

const token = (process.env.PROMO_BOT_TOKEN || "").trim();
const playUrl = (process.env.PLAY_URL || "").trim();
const poster = path.join(root, "assets", "poster.jpg");

if (!token) {
  console.error("PROMO_BOT_TOKEN missing");
  process.exit(1);
}
if (!playUrl.startsWith("https://")) {
  console.error("PLAY_URL must be https");
  process.exit(1);
}
if (!fs.existsSync(poster)) {
  console.error("assets/poster.jpg missing");
  process.exit(1);
}

const api = `https://api.telegram.org/bot${token}`;

async function call(method, body) {
  const res = await fetch(`${api}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(`${method}: ${data.description || res.status}`);
  return data.result;
}

function keys(rows) {
  return {
    inline_keyboard: rows.map((row) =>
      row.map(([text]) => ({ text, url: playUrl }))
    ),
  };
}

async function sendPoster(chatId, caption, rows) {
  const form = new FormData();
  form.set("chat_id", String(chatId));
  form.set("caption", caption);
  form.set("reply_markup", JSON.stringify(keys(rows)));
  form.set("photo", new Blob([fs.readFileSync(poster)]), "poster.jpg");
  const res = await fetch(`${api}/sendPhoto`, { method: "POST", body: form });
  const data = await res.json();
  if (!data.ok) throw new Error(`sendPhoto: ${data.description || res.status}`);
}

async function welcome(chatId) {
  await sendPoster(chatId, "10 MIN WITHDRAWAL + 200% BONUS.", [
    [
      ["Play Now", playUrl],
      ["Claim 200% Bonus", playUrl],
    ],
    [["Guaranteed 10-Min Withdrawal", playUrl]],
  ]);
  await sendPoster(
    chatId,
    [
      "एका बॉलवर मॅच जिंकत नाही, मग एका बोनसवर का थांबायचं?",
      "",
      "550% वेलकम लॅडर आता LIVE आहे.",
      "पहिला: 200% | दुसरा: 150% | तिसरा: 100% | चौथा: 100%",
      "",
      "प्रत्येक पेमेंट 10 मिनिटांत.",
    ].join("\n"),
    [
      [
        ["आता खेळा", playUrl],
        ["संपर्क करा", playUrl],
      ],
      [["200% बोनस मिळवा", playUrl]],
    ]
  );
}

async function boot() {
  await call("deleteWebhook", { drop_pending_updates: false });
  await call("setMyCommands", {
    commands: [{ command: "start", description: "Open bonus" }],
  });
  try {
    await call("setChatMenuButton", {
      menu_button: { type: "web_app", text: "Play Now", web_app: { url: playUrl } },
    });
  } catch (err) {
    console.warn("menu button skipped", err?.message || err);
  }
  const me = await call("getMe");
  console.log(`CreasePlay polling @${me.username}`);
}

let offset;
const abort = new AbortController();
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    abort.abort();
    process.exit(0);
  });
}

await boot();
while (!abort.signal.aborted) {
  try {
    const updates = await call("getUpdates", {
      timeout: 25,
      offset,
      allowed_updates: ["message"],
    });
    for (const u of updates) {
      offset = u.update_id + 1;
      const msg = u.message;
      if (!msg || msg.chat?.type !== "private") continue;
      const text = String(msg.text || "");
      if (text.startsWith("/start") || text.startsWith("/help")) {
        await welcome(msg.chat.id);
      }
    }
  } catch (err) {
    console.warn(err?.message || err);
    await new Promise((r) => setTimeout(r, 3000));
  }
}
