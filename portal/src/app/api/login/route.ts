import { NextResponse } from "next/server";
import { setPortalSession } from "@/lib/session";
import { callPublic } from "@/lib/nodeApi";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!username || !password) {
      return NextResponse.json({ ok: false, error: "Username and password required" }, { status: 400 });
    }
    const data = await callPublic("/public/portal/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    if (!data.ok) {
      return NextResponse.json(
        { ok: false, error: data.error || data.detail || "Invalid login" },
        { status: data.status === 401 ? 401 : data.status || 500 },
      );
    }
    await setPortalSession({
      telegramId: Number(data.telegramId),
      username: String(data.username),
    });
    return NextResponse.json({ ok: true, username: data.username });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "Login failed" },
      { status: 500 },
    );
  }
}
