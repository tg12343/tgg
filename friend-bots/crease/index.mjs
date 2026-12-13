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
const posterEn = path.join(root, "assets", "poster.jpg");
const posterHi = path.join(root, "assets", "poster-hi.jpg");
const avatar = path.join(root, "assets", "avatar.jpg");
const dataDir = path.join(root, "data");
const usersFile = path.join(dataDir, "users.json");
const stateFile = path.join(dataDir, "broadcast-state.json");
const HOUR_MS = 60 * 60 * 1000;
const broadcastEveryMs = Math.max(
  60_000,
  Number(process.env.BROADCAST_EVERY_MS || HOUR_MS) || HOUR_MS
);
const sendDelayMs = Math.max(35, Number(process.env.BROADCAST_DELAY_MS || 50) || 50);

if (!token) {
  console.error("PROMO_BOT_TOKEN missing");
  process.exit(1);
}
if (!playUrl.startsWith("https://")) {
  console.error("PLAY_URL must be https");
  process.exit(1);
}
if (!fs.existsSync(posterEn)) {
  console.error("assets/poster.jpg missing");
  process.exit(1);
}
if (!fs.existsSync(posterHi)) {
  console.error("assets/poster-hi.jpg missing");
  process.exit(1);
}

fs.mkdirSync(dataDir, { recursive: true });

const api = `https://api.telegram.org/bot${token}`;

function readJson(file, fallback) {
  try {
    if (!fs.existsSync(file)) return fallback;
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJson(file, value) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`);
  fs.renameSync(tmp, file);
}

/** @returns {Record<string, {chatId:number, username?:string, firstName?:string, startedAt:string, lastSeenAt:string, blocked?:boolean}>} */
function loadUsers() {
  const raw = readJson(usersFile, {});
  return raw && typeof raw === "object" ? raw : {};
}

function saveUsers(users) {
  writeJson(usersFile, users);
}

function loadState() {
  const raw = readJson(stateFile, {});
  return {
    lastBroadcastAt: Number(raw.lastBroadcastAt || 0) || 0,
  };
}

function saveState(state) {
  writeJson(stateFile, state);
}

function rememberUser(msg) {
  const chatId = msg.chat?.id;
  if (!chatId) return;
  const key = String(chatId);
  const users = loadUsers();
  const now = new Date().toISOString();
  const prev = users[key];
  users[key] = {
    chatId,
    username: msg.from?.username || prev?.username || undefined,
    firstName: msg.from?.first_name || prev?.firstName || undefined,
    startedAt: prev?.startedAt || now,
    lastSeenAt: now,
    blocked: false,
  };
  saveUsers(users);
}

async function call(method, body) {
  const res = await fetch(`${api}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json();
  if (!data.ok) {
    const err = new Error(`${method}: ${data.description || res.status}`);
    err.code = data.error_code;
    err.description = data.description;
    throw err;
  }
  return data.result;
}

function keys(rows) {
  return {
    inline_keyboard: rows.map((row) =>
      row.map(([text]) => ({ text, url: playUrl }))
    ),
  };
}

async function sendPoster(chatId, imagePath, caption, rows) {
  const form = new FormData();
  form.set("chat_id", String(chatId));
  form.set("caption", caption);
  form.set("reply_markup", JSON.stringify(keys(rows)));
  form.set(
    "photo",
    new Blob([fs.readFileSync(imagePath)]),
    path.basename(imagePath)
  );
  const res = await fetch(`${api}/sendPhoto`, { method: "POST", body: form });
  const data = await res.json();
  if (!data.ok) {
    const err = new Error(`sendPhoto: ${data.description || res.status}`);
    err.code = data.error_code;
    err.description = data.description;
    throw err;
  }
}

async function welcome(chatId) {
  // /start → one English message only.
  await sendPoster(chatId, posterEn, "10 MIN WITHDRAWAL + 200% BONUS.", [
    [
      ["🚀 Play Now", playUrl],
      ["Claim 200% Bonus", playUrl],
    ],
    [["Guaranteed 10-Min Withdrawal", playUrl]],
  ]);
}

async function hourlyMessage(chatId) {
  // Recurring blast → Hindi/Marathi poster only.
  await sendPoster(
    chatId,
    posterHi,
    [
      "एका बॉलवर मॅच जिंकत नाही, मग एका बोनसवर का थांबायचं?",
      "",
      "550% वेलकम लॅडर आता LIVE आहे.",
      "पहिला: 200% | दुसरा: 150% | तिसरा: 100% | चौथा: 100%",
      "",
      "⚡ प्रत्येक विजय पेमेंट फक्त 10 मिनिटांत गॅरंटीड.",
    ].join("\n"),
    [
      [
        ["आता खेळा", playUrl],
        ["संपर्क करा", playUrl],
      ],
      [["200% बोनस मिळवा 💰", playUrl]],
    ]
  );
}

function isBlockedError(err) {
  const d = String(err?.description || err?.message || "").toLowerCase();
  return (
    err?.code === 403 ||
    d.includes("blocked by the user") ||
    d.includes("user is deactivated") ||
    d.includes("chat not found")
  );
}

async function sleep(ms) {
  await new Promise((r) => setTimeout(r, ms));
}

let broadcasting = false;

async function broadcastHourly() {
  if (broadcasting) return;
  broadcasting = true;
  const started = Date.now();
  try {
    const users = loadUsers();
    const ids = Object.values(users).filter((u) => u && !u.blocked && u.chatId);
    let ok = 0;
    let fail = 0;
    let blocked = 0;
    console.log(`hourly blast start users=${ids.length}`);
    for (const u of ids) {
      try {
        await hourlyMessage(u.chatId);
        ok += 1;
      } catch (err) {
        if (isBlockedError(err)) {
          users[String(u.chatId)] = {
            ...u,
            blocked: true,
            lastSeenAt: new Date().toISOString(),
          };
          blocked += 1;
        } else {
          fail += 1;
          console.warn(`blast ${u.chatId}:`, err?.message || err);
        }
      }
      await sleep(sendDelayMs);
    }
    saveUsers(users);
    saveState({ lastBroadcastAt: Date.now() });
    console.log(
      `hourly blast done ok=${ok} blocked=${blocked} fail=${fail} ms=${Date.now() - started}`
    );
  } finally {
    broadcasting = false;
  }
}

function scheduleBroadcasts() {
  const tick = async () => {
    const state = loadState();
    const due = Date.now() - state.lastBroadcastAt >= broadcastEveryMs;
    if (!due) return;
    await broadcastHourly();
  };
  // Check often; only send when a full hour passed since last blast.
  setInterval(() => {
    tick().catch((err) => console.warn("broadcast tick", err?.message || err));
  }, 30_000);
  console.log(`hourly blast armed every=${broadcastEveryMs}ms`);
}

async function syncBotProfile() {
  await call("setMyName", { name: "1Win Pitch" });
  await call("setMyShortDescription", {
    short_description: "10 min withdrawal. 200% bonus. Play now.",
  });
  // Shown in the empty chat under "What can this bot do?"
  await call("setMyDescription", {
    description:
      "🎉 Get 550% Welcome Bonus — Aviator, Crazy Time, Fortune Tiger and more. Claim now.",
  });
  await call("setMyCommands", {
    commands: [{ command: "start", description: "Claim bonus" }],
  });
  try {
    await call("setChatMenuButton", {
      menu_button: {
        type: "web_app",
        text: "Play Now",
        web_app: { url: playUrl },
      },
    });
  } catch (err) {
    console.warn("menu button skipped", err?.message || err);
  }
  const pic = fs.existsSync(avatar) ? avatar : posterEn;
  try {
    const form = new FormData();
    form.set(
      "photo",
      JSON.stringify({ type: "static", photo: "attach://avatar" })
    );
    form.set("avatar", new Blob([fs.readFileSync(pic)]), "avatar.jpg");
    const res = await fetch(`${api}/setMyProfilePhoto`, {
      method: "POST",
      body: form,
    });
    const data = await res.json();
    if (!data.ok) {
      console.warn("profile photo skipped", data.description || res.status);
    }
  } catch (err) {
    console.warn("profile photo skipped", err?.message || err);
  }
}

async function boot() {
  await call("deleteWebhook", { drop_pending_updates: false });
  await syncBotProfile();
  // Don't blast right after restart — wait a full hour from now if never set.
  const state = loadState();
  if (!state.lastBroadcastAt) {
    saveState({ lastBroadcastAt: Date.now() });
  }
  const me = await call("getMe");
  const n = Object.keys(loadUsers()).length;
  console.log(`1Win Pitch polling @${me.username} stored_users=${n}`);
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
scheduleBroadcasts();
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
        rememberUser(msg);
        await welcome(msg.chat.id);
      }
    }
  } catch (err) {
    console.warn(err?.message || err);
    await sleep(3000);
  }
}
