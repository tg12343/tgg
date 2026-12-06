import { NextResponse } from "next/server";
import { getPortalSession } from "@/lib/session";
import { callNode } from "@/lib/nodeApi";

export async function GET() {
  const session = await getPortalSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    const data = await callNode(`/portal/users/${session.telegramId}/me`);
    if (data?.account) {
      data.account.username = session.username;
    }
    return NextResponse.json(data);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to load profile";
    const status = /not found/i.test(msg) ? 404 : 500;
    return NextResponse.json({ ok: false, error: msg }, { status });
  }
}
