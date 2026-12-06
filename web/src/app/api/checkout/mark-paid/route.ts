import { callPublic } from "@/lib/nodeApi";
import { NextResponse } from "next/server";

/** Thin BFF — Hostinger owns mark-paid + Supabase. */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { status, data } = await callPublic("/public/checkout/mark-paid", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return NextResponse.json(data, { status });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
