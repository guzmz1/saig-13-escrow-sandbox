import { NextResponse } from "next/server";
import { resetDatabase } from "@/lib/db";
import { buildEscrowPayload } from "@/lib/escrow-payload";

export const dynamic = "force-dynamic";

export async function POST() {
  resetDatabase();
  return NextResponse.json({
    ok: true,
    state: buildEscrowPayload(),
  });
}
