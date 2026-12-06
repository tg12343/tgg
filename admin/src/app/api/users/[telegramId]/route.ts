import { NextResponse } from "next/server";
import { NodeApiError, nodeAdmin } from "@/lib/nodeAdmin";

export async function GET(
  _req: Request,
  context: { params: Promise<{ telegramId: string }> },
) {
  try {
    const { telegramId } = await context.params;
    const data = await nodeAdmin(`/admin/users/${encodeURIComponent(telegramId)}`);
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof NodeApiError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
