import { NextResponse } from "next/server";
import { systemStatus } from "@/lib/system";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await systemStatus(), { headers: { "Cache-Control": "no-store" } });
}
