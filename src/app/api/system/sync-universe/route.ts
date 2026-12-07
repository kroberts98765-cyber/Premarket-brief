import { NextResponse } from "next/server";
import { syncUniverse } from "@/lib/system";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST() {
  const result = await syncUniverse();
  return NextResponse.json(result, { status: result.ok ? 200 : 503 });
}
