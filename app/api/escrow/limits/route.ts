import { NextResponse } from "next/server";
import { loadDatabase, saveDatabase } from "@/lib/db";
import { updateSandboxLimits } from "@/lib/escrow-engine";
import { buildEscrowPayload } from "@/lib/escrow-payload";

export const dynamic = "force-dynamic";

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as {
      maxSingleOrderCents?: number;
      maxDailyUserCents?: number;
      defaultTimeoutMinutes?: number;
    };
    const db = loadDatabase();
    const limits = updateSandboxLimits(db, {
      maxSingleOrderCents:
        body.maxSingleOrderCents !== undefined ? Number(body.maxSingleOrderCents) : undefined,
      maxDailyUserCents:
        body.maxDailyUserCents !== undefined ? Number(body.maxDailyUserCents) : undefined,
      defaultTimeoutMinutes:
        body.defaultTimeoutMinutes !== undefined ? Number(body.defaultTimeoutMinutes) : undefined,
    });
    saveDatabase(db);

    return NextResponse.json({
      ok: true,
      limits,
      state: buildEscrowPayload(db),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "限额更新失败";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
