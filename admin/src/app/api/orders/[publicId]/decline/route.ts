import { NextResponse } from "next/server";
import { NodeApiError, nodeAdmin } from "@/lib/nodeAdmin";

export async function POST(
  _req: Request,
  context: { params: Promise<{ publicId: string }> },
) {
  try {
    const { publicId } = await context.params;
    const data = await nodeAdmin(`/admin/orders/${encodeURIComponent(publicId)}/decline`, {
      method: "POST",
      body: JSON.stringify({ reason: "Payment not received" }),
    });
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof NodeApiError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
