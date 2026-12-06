import { NextResponse } from "next/server";
import { NodeApiError, nodeAdmin } from "@/lib/nodeAdmin";

export async function GET() {
  try {
    const data = await nodeAdmin("/admin/settings");
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof NodeApiError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const data = await nodeAdmin("/admin/settings", {
      method: "PUT",
      body: JSON.stringify(body),
    });
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof NodeApiError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
