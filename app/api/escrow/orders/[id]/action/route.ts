import { NextResponse } from "next/server";
import { loadDatabase, saveDatabase } from "@/lib/db";
import {
  acceptEscrowOrder,
  cancelFrozenOrder,
  confirmAndReleaseOrder,
  markOrderDelivered,
  raiseOrderDispute,
  resolveOrderDispute,
  timeoutRefundOrder,
} from "@/lib/escrow-engine";
import { buildEscrowPayload } from "@/lib/escrow-payload";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      action?: string;
      helperId?: string;
      raisedBy?: "REQUESTER" | "HELPER";
      reason?: string;
      resolutionType?: "REFUND_REQUESTER" | "RELEASE_HELPER" | "SPLIT";
      helperReleaseCents?: number;
      arbiterNote?: string;
    };

    const db = loadDatabase();
    if(db.meal?.order===id && ['route','here'].includes(db.meal.phase)){
      throw Error('带饭协商单请在「帮我带饭」中完成送达与主人确认。')
    }
    let order;

    switch (body.action) {
      case "accept":
        order = acceptEscrowOrder(db, id, body.helperId ?? "");
        break;
      case "deliver":
        order = markOrderDelivered(db, id);
        break;
      case "confirm":
        order = confirmAndReleaseOrder(db, id);
        break;
      case "timeout":
        order = timeoutRefundOrder(db, id, { simulated: true });
        break;
      case "cancel":
        order = cancelFrozenOrder(db, id);
        break;
      case "dispute":
        order = raiseOrderDispute(db, id, {
          raisedBy: body.raisedBy ?? "REQUESTER",
          reason: body.reason ?? "",
        });
        break;
      case "resolve":
        order = resolveOrderDispute(db, id, {
          type: body.resolutionType ?? "REFUND_REQUESTER",
          helperReleaseCents: body.helperReleaseCents,
          arbiterNote: body.arbiterNote ?? "",
        });
        break;
      default:
        return NextResponse.json(
          { ok: false, error: `未知操作类型：${String(body.action)}` },
          { status: 400 }
        );
    }

    saveDatabase(db);
    return NextResponse.json({
      ok: true,
      order,
      state: buildEscrowPayload(db),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "操作失败";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
