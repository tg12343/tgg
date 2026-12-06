import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/session";
import { callNode } from "@/lib/nodeApi";

export async function POST(req: Request) {
  const session = await getPortalSession();
  if (!session) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const chatId = Number(body.chat_id);
  if (!Number.isFinite(chatId) || chatId === 0) {
    return NextResponse.json({ ok: false, error: "chat_id required" }, { status: 400 });
  }
  try {
    const data = await callNode(`/portal/users/${session.telegramId}/channels/confirm`, {
      method: "POST",
      body: JSON.stringify({ chat_id: chatId }),
    });
    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message || "Failed" }, { status: 400 });
  }
}
