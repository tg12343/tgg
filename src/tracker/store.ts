import { getClient } from "../db.js";

const PRESENT = new Set(["member", "administrator", "creator", "restricted"]);

function nowIso() {
  return new Date().toISOString();
}

export async function upsertTrackerChannel(input: {
  chatId: number;
  title?: string | null;
  username?: string | null;
  chatType?: string | null;
  botStatus?: string | null;
  status?: "active" | "left";
  addedByUserId?: number | null;
}) {
  const chatId = Number(input.chatId);
  if (!Number.isFinite(chatId)) return null;
  const now = nowIso();
  const { data: existing } = await getClient()
    .from("tracker_channels")
    .select("first_seen_at")
    .eq("chat_id", chatId)
    .maybeSingle();

  const row = {
    chat_id: chatId,
    title: input.title ? String(input.title).slice(0, 256) : null,
    username: input.username
      ? String(input.username).replace(/^@/, "").toLowerCase()
      : null,
    chat_type: input.chatType || "channel",
    status: input.status || "active",
    bot_status: input.botStatus || null,
    added_by_user_id:
      input.addedByUserId != null && Number.isFinite(Number(input.addedByUserId))
        ? Number(input.addedByUserId)
        : null,
    last_event_at: now,
    updated_at: now,
    first_seen_at: existing?.first_seen_at || now,
  };

  const { data, error } = await getClient()
    .from("tracker_channels")
    .upsert(row, { onConflict: "chat_id" })
    .select("*")
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertTrackerMember(input: {
  chatId: number;
  userId: number;
  username?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  languageCode?: string | null;
  isPremium?: boolean;
  isBot?: boolean;
  status?: string;
}) {
  const chatId = Number(input.chatId);
  const userId = Number(input.userId);
  if (!Number.isFinite(chatId) || !Number.isFinite(userId) || userId <= 0) return null;

  const status = String(input.status || "member").toLowerCase();
  const isPresent = PRESENT.has(status);
  const now = nowIso();
  const username = input.username
    ? String(input.username).replace(/^@/, "").toLowerCase()
    : null;

  const { data: existing } = await getClient()
    .from("tracker_members")
    .select("first_seen_at,joined_at,username,first_name,last_name")
    .eq("chat_id", chatId)
    .eq("user_id", userId)
    .maybeSingle();

  const row: Record<string, unknown> = {
    chat_id: chatId,
    user_id: userId,
    username,
    first_name: input.firstName ? String(input.firstName).slice(0, 128) : null,
    last_name: input.lastName ? String(input.lastName).slice(0, 128) : null,
    language_code: input.languageCode ? String(input.languageCode).slice(0, 16) : null,
    is_premium: Boolean(input.isPremium),
    is_bot: Boolean(input.isBot),
    status,
    is_present: isPresent,
    last_seen_at: now,
    updated_at: now,
    first_seen_at: existing?.first_seen_at || now,
  };

  if (isPresent) {
    row.joined_at = existing?.joined_at || now;
    row.left_at = null;
  } else {
    row.left_at = now;
    if (existing?.joined_at) row.joined_at = existing.joined_at;
  }

  if (!isPresent && existing) {
    if (!row.username && existing.username) row.username = existing.username;
    if (!row.first_name && existing.first_name) row.first_name = existing.first_name;
    if (!row.last_name && existing.last_name) row.last_name = existing.last_name;
  }

  const { data, error } = await getClient()
    .from("tracker_members")
    .upsert(row, { onConflict: "chat_id,user_id" })
    .select("*")
    .maybeSingle();
  if (error) throw error;

  await getClient()
    .from("tracker_channels")
    .update({ last_event_at: now, updated_at: now })
    .eq("chat_id", chatId);

  return data;
}

async function headCount(
  chatId: number | null,
  extra?: { is_present?: boolean }
): Promise<number> {
  let q = getClient()
    .from("tracker_members")
    .select("chat_id", { count: "exact", head: true })
    .eq("is_bot", false);
  if (chatId != null) q = q.eq("chat_id", chatId);
  if (extra?.is_present != null) q = q.eq("is_present", extra.is_present);
  const { count, error } = await q;
  if (error) throw error;
  return Number(count || 0);
}

export async function countTrackerForChat(chatId: number) {
  const id = Number(chatId);
  if (!Number.isFinite(id)) return { total: 0, present: 0, left: 0 };
  const [total, present, left] = await Promise.all([
    headCount(id),
    headCount(id, { is_present: true }),
    headCount(id, { is_present: false }),
  ]);
  return { total, present, left };
}

export async function listTrackerMembers(chatId: number, limit = 80) {
  const id = Number(chatId);
  if (!Number.isFinite(id)) return [];
  const { data, error } = await getClient()
    .from("tracker_members")
    .select(
      "chat_id,user_id,username,first_name,last_name,language_code,is_premium,status,is_present,first_seen_at,joined_at,left_at,last_seen_at"
    )
    .eq("chat_id", id)
    .eq("is_bot", false)
    .order("last_seen_at", { ascending: false, nullsFirst: false })
    .limit(Math.min(200, Math.max(1, limit)));
  if (error) throw error;
  return data || [];
}

export async function listTrackerChannels() {
  const { data, error } = await getClient()
    .from("tracker_channels")
    .select("chat_id,title,username,chat_type,status,bot_status,first_seen_at,last_event_at")
    .order("last_event_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  const channels = data || [];
  const out = [];
  for (const ch of channels) {
    const counts = await countTrackerForChat(Number(ch.chat_id));
    out.push({ ...ch, ...counts });
  }
  return out;
}

export async function getTrackerChannel(chatId: number) {
  const { data, error } = await getClient()
    .from("tracker_channels")
    .select("*")
    .eq("chat_id", chatId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function listTrackerDailyAdds(chatId: number, days = 120) {
  const id = Number(chatId);
  if (!Number.isFinite(id)) return [];
  const span = Math.min(180, Math.max(7, Math.floor(days)));
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const jobs: { day: string; start: string; end: string }[] = [];
  for (let i = 0; i < span; i++) {
    const startMs = todayUtc - i * 86_400_000;
    jobs.push({
      day: new Date(startMs).toISOString().slice(0, 10),
      start: new Date(startMs).toISOString(),
      end: new Date(startMs + 86_400_000).toISOString(),
    });
  }
  const countDay = async (start: string, end: string) => {
    const { count, error } = await getClient()
      .from("tracker_members")
      .select("chat_id", { count: "exact", head: true })
      .eq("chat_id", id)
      .eq("is_bot", false)
      .gte("first_seen_at", start)
      .lt("first_seen_at", end);
    if (error) throw error;
    return Number(count || 0);
  };
  const out: { day: string; added: number }[] = [];
  for (let i = 0; i < jobs.length; i += 20) {
    const slice = jobs.slice(i, i + 20);
    const counts = await Promise.all(slice.map((j) => countDay(j.start, j.end)));
    slice.forEach((j, idx) => {
      const added = counts[idx] || 0;
      if (added > 0) out.push({ day: j.day, added });
    });
  }
  return out;
}

export async function trackerLedgerStats() {
  const [people, present, left] = await Promise.all([
    headCount(null),
    headCount(null, { is_present: true }),
    headCount(null, { is_present: false }),
  ]);
  const { count, error } = await getClient()
    .from("tracker_channels")
    .select("chat_id", { count: "exact", head: true })
    .eq("status", "active");
  if (error) throw error;
  return {
    people,
    present,
    left,
    channels_active: Number(count || 0),
  };
}
