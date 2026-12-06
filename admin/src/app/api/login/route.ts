import { NextResponse } from "next/server";
import { apiBaseUrl, setAdminSession } from "@/lib/session";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const username = String(body.username || "").trim();
    const password = String(body.password || "");
    if (!username || !password) {
      return NextResponse.json({ ok: false, error: "Username and password required" }, { status: 400 });
    }
    const res = await fetch(`${apiBaseUrl()}/admin/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: data.detail || data.error || "Invalid login" },
        { status: res.status },
      );
    }
    const token = String(data.token || "");
    if (!token) {
      return NextResponse.json({ ok: false, error: "No session returned" }, { status: 502 });
    }
    await setAdminSession(token);
    return NextResponse.json({ ok: true, operator: data.operator });
  } catch {
    return NextResponse.json(
      { ok: false, error: "API offline — start bot API on :8000" },
      { status: 502 },
    );
  }
}
