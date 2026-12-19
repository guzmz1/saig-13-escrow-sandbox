import { NextResponse } from "next/server";
import { loadDatabase, saveDatabase } from "@/lib/db";
import { createEscrowOrder } from "@/lib/escrow-engine";
import { buildEscrowPayload } from "@/lib/escrow-payload";
import type { TaskCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      requestKey?:string;
      requesterId?: string;
      title?: string;
      category?: TaskCategory;
      pickupLocation?: string;
      dropoffLocation?: string;
      amountCents?: number;
      timeoutMinutes?: number;
    };

    const db = loadDatabase();
    const key=body.requestKey;
    if(key!==undefined && (typeof key!=="string"||!/^[-a-zA-Z0-9]{12,80}$/.test(key))) throw Error("请求编号不正确");
    const previous=key && db.escrowOrders.find(o=>o.requestKey===key);
    if(previous){
      if(previous.requesterId!==body.requesterId||previous.title!==body.title?.trim()||
        previous.pickupLocation!==body.pickupLocation?.trim()||previous.dropoffLocation!==body.dropoffLocation?.trim()||
        previous.amountCents!==body.amountCents||previous.category!==body.category) throw Error("同一请求不能更改订单内容");
      return NextResponse.json({ok:true,order:previous,state:buildEscrowPayload(db),replayed:true});
    }
    const order = createEscrowOrder(db, {
      requesterId: body.requesterId ?? "",
      title: body.title ?? "",
      category: body.category ?? "带饭",
      pickupLocation: body.pickupLocation ?? "",
      dropoffLocation: body.dropoffLocation ?? "",
      amountCents: body.amountCents ?? 0,
      timeoutMinutes: body.timeoutMinutes,
    });
    order.requestKey=key;
    saveDatabase(db);

    return NextResponse.json({
      ok: true,
      order,
      state: buildEscrowPayload(db),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "创建订单失败";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
