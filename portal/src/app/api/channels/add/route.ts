import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/session";
import { callNode } from "@/lib/nodeApi";

export async function POST(req: Request) {
  const session = await getPortalSession();
  if (!session) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const channel = String(body.channel || "").trim();
  const label = String(body.label || "").trim();
  const asPrivate = Boolean(body.private) || !channel;
  try {
    const data = await callNode(`/portal/users/${session.telegramId}/channels/add`, {
      method: "POST",
      body: JSON.stringify({
        channel: asPrivate ? "" : channel,
        private: asPrivate,
        label: label || (asPrivate ? "Private channel" : undefined),
      }),
    });
    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message || "Failed" }, { status: 400 });
  }
}
