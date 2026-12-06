import { NextResponse } from "next/server";
import { NodeApiError, nodeAdmin } from "@/lib/nodeAdmin";

export async function GET() {
  try {
    const data = await nodeAdmin("/admin/overview");
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof NodeApiError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
