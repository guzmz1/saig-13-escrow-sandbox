import { NextResponse } from "next/server";
import { buildEscrowPayload } from "@/lib/escrow-payload";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(buildEscrowPayload());
}
