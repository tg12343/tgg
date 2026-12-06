import { callPublic } from "@/lib/nodeApi";
import { NextResponse } from "next/server";

/** Thin BFF — Hostinger owns checkout + Supabase. */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const xf = req.headers.get("x-forwarded-for");
    const real = req.headers.get("x-real-ip");
    const { status, data, headers } = await callPublic("/public/checkout/create", {
      method: "POST",
      body: JSON.stringify(body),
      headers: {
        ...(xf ? { "X-Forwarded-For": xf } : {}),
        ...(real ? { "X-Real-IP": real } : {}),
      },
    });
    const retry = headers.get("retry-after");
    return NextResponse.json(data, {
      status,
      headers: retry ? { "Retry-After": retry } : undefined,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
