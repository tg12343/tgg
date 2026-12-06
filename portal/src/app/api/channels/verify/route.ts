import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/session";
import { callNode } from "@/lib/nodeApi";

export async function POST(req: Request) {
  const session = await getPortalSession();
  if (!session) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const channel = String(body.channel || "").trim();
  try {
    const data = await callNode(`/portal/users/${session.telegramId}/channels/verify`, {
      method: "POST",
      body: JSON.stringify({ channel }),
    });
    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message || "Failed" }, { status: 400 });
  }
}
