import { NextResponse } from "next/server";
import { NodeApiError, nodeAdmin } from "@/lib/nodeAdmin";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ telegramId: string }> },
) {
  try {
    const { telegramId } = await params;
    const body = await req.json().catch(() => ({}));
    const data = await nodeAdmin(`/admin/users/${encodeURIComponent(telegramId)}/block`, {
      method: "POST",
      body: JSON.stringify({ blocked: body.blocked !== false }),
    });
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof NodeApiError) {
      return NextResponse.json({ ok: false, error: e.message }, { status: e.status });
    }
    return NextResponse.json({ ok: false, error: "Block failed" }, { status: 500 });
  }
}
