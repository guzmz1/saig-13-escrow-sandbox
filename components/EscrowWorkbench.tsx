"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FastForward,
  Gavel,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type {
  EscrowOrder,
  LedgerEntry,
  ReconciliationReport,
  SandboxLimitsConfig,
  TaskCategory,
  VirtualStudent,
} from "@/lib/types";
import {
  formatTimeShort,
  formatYuan,
  LEDGER_TYPE_META,
  ORDER_STATUS_META,
  yuanToCents,
} from "@/lib/format";
import { StateDiagram } from "./StateDiagram";

export interface StudentWithUsage extends VirtualStudent {
  dailyUsedCents: number;
}

export interface EscrowStatePayload {
  updatedAt: string;
  limits: SandboxLimitsConfig;
  escrowPoolCents: number;
  students: StudentWithUsage[];
  escrowOrders: EscrowOrder[];
  ledger: LedgerEntry[];
  reconciliation: ReconciliationReport;
  historicalSeedCount: number;
}

export interface EscrowPrefillDraft {
  requesterId: string;
  helperId?: string;
  title: string;
  category: TaskCategory;
  pickupLocation: string;
  dropoffLocation: string;
  amountCents: number;
}

interface EscrowWorkbenchProps {
  focusOrder?:string;
  data: EscrowStatePayload;
  onDataChange: (next: EscrowStatePayload) => void;
  prefillDraft?: EscrowPrefillDraft | null;
  onPrefillConsumed?: () => void;
}

const CATEGORIES: TaskCategory[] = ["带饭", "取快递", "买日用品", "打印资料", "借物品"];

const TONE_BADGE_CLASS: Record<string, string> = {
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  blue: "bg-sky-50 text-sky-800 ring-sky-200",
  indigo: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  emerald: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
  rose: "bg-rose-50 text-rose-800 ring-rose-200",
  violet: "bg-violet-50 text-violet-800 ring-violet-200",
};

export function EscrowWorkbench({
  data,
  onDataChange,focusOrder,
  prefillDraft,
  onPrefillConsumed,
}: EscrowWorkbenchProps) {
  const studentMap = useMemo(() => {
    const m = new Map<string, StudentWithUsage>();
    for (const s of data.students) m.set(s.id, s);
    return m;
  }, [data.students]);

  const [selectedOrderId, setSelectedOrderId] = useState<string>(
    data.escrowOrders[0]?.id ?? ""
  );
  const [orderFilter, setOrderFilter] = useState<"ALL" | "ACTIVE" | "DISPUTED" | "DONE">("ALL");
  const requestRef=React.useRef({key:"",signature:""});
  const [recommended,recommend]=useState("");
  const [helperSelections, setHelperSelections] = useState<Record<string, string>>({});

  // Create order form
  const [requesterId, setRequesterId] = useState<string>("STU-01");
  const [category, setCategory] = useState<TaskCategory>("带饭");
  const [title, setTitle] = useState<string>("梅园一食堂帮忙带一份番茄牛腩盖饭");
  const [pickupLocation, setPickupLocation] = useState<string>("梅园一食堂二楼");
  const [dropoffLocation, setDropoffLocation] = useState<string>("梅园1栋楼下");
  const [amountYuan, setAmountYuan] = useState<string>("12");
  const [timeoutMin, setTimeoutMin] = useState<string>(
    String(data.limits.defaultTimeoutMinutes)
  );

  React.useEffect(()=>{
    if(focusOrder){setSelectedOrderId(focusOrder);requestAnimationFrame(()=>document.getElementById("orders")?.scrollIntoView({block:"start"}));}
  },[focusOrder]);
  React.useEffect(() => {
    if (!prefillDraft) return;
    recommend(prefillDraft.helperId??"");
    requestAnimationFrame(()=>document.getElementById("create")?.scrollIntoView({block:"start"}));
    setRequesterId(prefillDraft.requesterId);
    setCategory(prefillDraft.category);
    setTitle(prefillDraft.title);
    setPickupLocation(prefillDraft.pickupLocation);
    setDropoffLocation(prefillDraft.dropoffLocation);
    setAmountYuan(formatYuan(prefillDraft.amountCents));
    setFeedback({
      kind: "success",
      text: `已从 #15 需求匹配自动带入互助单草稿（${formatYuan(
        prefillDraft.amountCents
      )} 积分），下单后会优先选中推荐的同学，仍需手动确认接单。`,
    });
    onPrefillConsumed?.();
  }, [prefillDraft, onPrefillConsumed]);

  // Limits config form
  const [showLimitsEditor, setShowLimitsEditor] = useState<boolean>(false);
  const [singleLimitYuan, setSingleLimitYuan] = useState<string>(
    formatYuan(data.limits.maxSingleOrderCents)
  );
  const [dailyLimitYuan, setDailyLimitYuan] = useState<string>(
    formatYuan(data.limits.maxDailyUserCents)
  );
  const [defaultTimeoutInput, setDefaultTimeoutInput] = useState<string>(
    String(data.limits.defaultTimeoutMinutes)
  );

  // Modals
  const [disputeTargetOrder, setDisputeTargetOrder] = useState<EscrowOrder | null>(null);
  const [disputeRaisedBy, setDisputeRaisedBy] = useState<"REQUESTER" | "HELPER">("REQUESTER");
  const [disputeReason, setDisputeReason] = useState<string>("");

  const [arbTargetOrder, setArbTargetOrder] = useState<EscrowOrder | null>(null);
  const [arbType, setArbType] = useState<"REFUND_REQUESTER" | "RELEASE_HELPER" | "SPLIT">(
    "SPLIT"
  );
  const [arbHelperYuan, setArbHelperYuan] = useState<string>("7.50");
  const [arbNote, setArbNote] = useState<string>(
    "核实送达照片，物品有部分倾洒但接单方已实际跑腿配送，按 50% 拆分结算"
  );

  // Ledger & wallet filters
  const [bottomTab, setBottomTab] = useState<"ledger" | "reconciliation">("ledger");
  const [ledgerOrderFilter, setLedgerOrderFilter] = useState<string>("ALL");
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState<string>("ALL");
  const [walletSearch, setWalletSearch] = useState<string>("");

  // Feedback banner
  const [busy, setBusy] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const selectedOrder =
    data.escrowOrders.find((o) => o.id === selectedOrderId) ?? data.escrowOrders[0] ?? null;

  const filteredOrders = useMemo(() => {
    return data.escrowOrders.filter((o) => {
      if (orderFilter === "ALL") return true;
      if (orderFilter === "DISPUTED") return o.status === "DISPUTED";
      if (orderFilter === "ACTIVE") return !ORDER_STATUS_META[o.status].isTerminal;
      return ORDER_STATUS_META[o.status].isTerminal;
    });
  }, [data.escrowOrders, orderFilter]);

  const filteredLedger = useMemo(() => {
    return data.ledger.filter((entry) => {
      if (ledgerOrderFilter !== "ALL" && entry.orderId !== ledgerOrderFilter) return false;
      if (ledgerTypeFilter !== "ALL" && entry.type !== ledgerTypeFilter) return false;
      return true;
    });
  }, [data.ledger, ledgerOrderFilter, ledgerTypeFilter]);

  const filteredWallets = useMemo(() => {
    const q = walletSearch.trim().toLowerCase();
    const list = data.students.filter((s) => {
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.tuntunName.toLowerCase().includes(q) ||
        s.building.toLowerCase().includes(q)
      );
    });
    // Sort active wallets (changed or frozen) to the top for clarity
    return [...list].sort((a, b) => {
      const aActive = a.wallet.frozenCents > 0 || a.wallet.availableCents !== a.wallet.initialCents ? 1 : 0;
      const bActive = b.wallet.frozenCents > 0 || b.wallet.availableCents !== b.wallet.initialCents ? 1 : 0;
      if (bActive !== aActive) return bActive - aActive;
      return b.wallet.frozenCents - a.wallet.frozenCents;
    });
  }, [data.students, walletSearch]);

  const activeOrderCount = useMemo(
    () => data.escrowOrders.filter((o) => !ORDER_STATUS_META[o.status].isTerminal).length,
    [data.escrowOrders]
  );

  const currentRequester = studentMap.get(requesterId);

  const notify = (kind: "success" | "error", text: string) => {
    setFeedback({ kind, text });
  };

  const refreshState = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/escrow/state", { cache: "no-store" });
      const json = (await res.json()) as EscrowStatePayload;
      onDataChange(json);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const parsedAmount = Number(amountYuan);
      if (Number.isNaN(parsedAmount)) {
        notify("error", "请输入合法的跑腿费数字。");
        return;
      }
      const signature=JSON.stringify([requesterId,category,title,pickupLocation,dropoffLocation,parsedAmount,timeoutMin]);
      if(requestRef.current.signature!==signature)requestRef.current={signature,key:crypto.randomUUID()};
      const res = await fetch("/api/escrow/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestKey:requestRef.current.key,
          requesterId,
          category,
          title,
          pickupLocation,
          dropoffLocation,
          amountCents: yuanToCents(parsedAmount),
          timeoutMinutes: Number(timeoutMin) || data.limits.defaultTimeoutMinutes,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        notify("error", json.error || "下单失败");
        return;
      }
      onDataChange(json.state);
      requestRef.current={key:"",signature:""};
      if(recommended && recommended!==requesterId) setHelperSelections(prev=>({...prev,[json.order.id]:recommended}));
      recommend("");
      setSelectedOrderId(json.order.id);
      requestAnimationFrame(()=>document.getElementById("orders")?.scrollIntoView({block:"start"}));
      notify(
        "success",
        `订单 ${json.order.id} 创建成功！已从 ${studentMap.get(requesterId)?.name ?? requesterId} 冻结 ${formatYuan(
          json.order.amountCents
        )} 积分进入担保池。`
      );
    } catch {
      notify("error", "网络请求失败，请检查本地服务是否运行。");
    } finally {
      setBusy(false);
    }
  };

  const runOrderAction = async (
    orderId: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/escrow/orders/${orderId}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        notify("error", json.error || "操作执行失败");
        return false;
      }
      onDataChange(json.state);
      setSelectedOrderId(orderId);
      notify("success", successMsg);
      return true;
    } catch {
      notify("error", "操作请求异常，请重试。");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleSaveLimits = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/escrow/limits", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          maxSingleOrderCents: yuanToCents(Number(singleLimitYuan)),
          maxDailyUserCents: yuanToCents(Number(dailyLimitYuan)),
          defaultTimeoutMinutes: Number(defaultTimeoutInput),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        notify("error", json.error || "限额更新失败");
        return;
      }
      onDataChange(json.state);
      setShowLimitsEditor(false);
      notify(
        "success",
        `风控限额已更新：单笔上限 ${formatYuan(
          json.limits.maxSingleOrderCents
        )}，每日上限 ${formatYuan(json.limits.maxDailyUserCents)}。`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResetSandbox = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/escrow/reset", { method: "POST" });
      const json = await res.json();
      if (json.ok) {
        onDataChange(json.state);
        setSelectedOrderId(json.state.escrowOrders[0]?.id ?? "");
        setSingleLimitYuan(formatYuan(json.state.limits.maxSingleOrderCents));
        setDailyLimitYuan(formatYuan(json.state.limits.maxDailyUserCents));
        setDefaultTimeoutInput(String(json.state.limits.defaultTimeoutMinutes));
        setLedgerOrderFilter("ALL");
        setLedgerTypeFilter("ALL");
        notify("success", "沙盒数据已一键重置为初始演示状态（全站对账 0.00 误差）。");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "流水号",
      "时间",
      "订单号",
      "类型",
      "转出账户",
      "转入账户",
      "金额(虚拟元)",
      "托管池余额(虚拟元)",
      "账户余额快照",
      "备注",
    ];
    const rows = filteredLedger.map((e) => [
      e.id,
      e.timestamp,
      e.orderId,
      LEDGER_TYPE_META[e.type].label,
      e.fromAccountLabel,
      e.toAccountLabel,
      formatYuan(e.amountCents),
      formatYuan(e.escrowPoolAfterCents),
      e.balanceSnapshot,
      e.note,
    ]);
    const csv =
      "\uFEFF" +
      [headers, ...rows]
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
        .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tuntun-escrow-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openArbitrationModal = (order: EscrowOrder) => {
    setArbTargetOrder(order);
    setArbType("SPLIT");
    setArbHelperYuan(formatYuan(Math.floor(order.amountCents / 2)));
    setArbNote("核实双方凭证后，接单方已完成大部分配送但有轻微破损，按比例拆分结算");
  };

  const submitDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeTargetOrder) return;
    const ok = await runOrderAction(
      disputeTargetOrder.id,
      { action: "dispute", raisedBy: disputeRaisedBy, reason: disputeReason },
      `订单 ${disputeTargetOrder.id} 已转入人工争议仲裁，担保资金保持锁定！`
    );
    if (ok) {
      setDisputeTargetOrder(null);
      setDisputeReason("");
    }
  };

  const submitArbitration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!arbTargetOrder) return;
    const helperCents = yuanToCents(Number(arbHelperYuan));
    const ok = await runOrderAction(
      arbTargetOrder.id,
      {
        action: "resolve",
        resolutionType: arbType,
        helperReleaseCents: arbType === "SPLIT" ? helperCents : undefined,
        arbiterNote: arbNote,
      },
      `订单 ${arbTargetOrder.id} 人工仲裁已完成，资金已自动清算入账并写入复式流水！`
    );
    if (ok) {
      setArbTargetOrder(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Feedback toast banner (sticky floating so always visible even when scrolled) */}
      {feedback && (
        <div
          role="alert"
          className={`sticky top-[74px] z-20 flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm shadow-md backdrop-blur ${
            feedback.kind === "success"
              ? "border-emerald-300 bg-emerald-50/95 text-emerald-900"
              : "border-rose-300 bg-rose-50/95 text-rose-900"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {feedback.kind === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span className="font-medium">{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="rounded p-0.5 opacity-70 hover:opacity-100"
            aria-label="关闭提示"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Top KPI & Reconciliation Bar */}
      <section className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">托管余额</span>
            <Wallet className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="tabular-nums text-2xl font-bold text-slate-900">
              {formatYuan(data.escrowPoolCents)}
            </span>
            <span className="text-xs text-slate-500">虚拟积分</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            在途托管订单 <strong className="text-amber-700">{activeOrderCount}</strong> 笔 · 资金隔离锁定中
          </p>
        </div>

        <button
          type="button"
          onClick={() => { setBottomTab("reconciliation"); document.getElementById("records")?.scrollIntoView(); }}
          className={`rounded-2xl border p-4 text-left shadow-xs transition ${
            data.reconciliation.isBalanced
              ? "border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50"
              : "border-rose-300 bg-rose-50"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-emerald-800">四维实时对账 ↗</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-bold text-emerald-700">
              {data.reconciliation.isBalanced ? "账目平衡 · 0.00 误差" : "检测到异常差额"}
            </span>
          </div>
          <p className="mt-1 text-xs text-emerald-800/80">
            总发行 {formatYuan(data.reconciliation.initialIssuedCents)} ＝ 可用{" "}
            {formatYuan(data.reconciliation.totalAvailableCents)} ＋ 冻结{" "}
            {formatYuan(data.reconciliation.totalFrozenCents)}
          </p>
        </button>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">累计放款 / 原路退回</span>
            <Scale className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <div>
              <span className="tabular-nums text-xl font-bold text-emerald-700">
                {formatYuan(data.reconciliation.settledVolumeCents)}
              </span>
              <span className="ml-1 text-[11px] text-slate-500">已放款</span>
            </div>
            <span className="text-slate-300">/</span>
            <div>
              <span className="tabular-nums text-xl font-bold text-slate-700">
                {formatYuan(data.reconciliation.refundedVolumeCents)}
              </span>
              <span className="ml-1 text-[11px] text-slate-500">已退回</span>
            </div>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            已记录不可篡改复式流水 <strong className="text-slate-700">{data.ledger.length}</strong> 笔
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">红线风控限额（可配置）</span>
            <button
              type="button"
              onClick={() => setShowLimitsEditor((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
            >
              <Settings2 className="h-3 w-3" />
              {showLimitsEditor ? "收起" : "修改限额"}
            </button>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tabular-nums text-xl font-bold text-slate-900">
              单笔 ≤ {formatYuan(data.limits.maxSingleOrderCents)}
            </span>
            <span className="text-xs font-medium text-slate-500">
              / 每日 ≤ {formatYuan(data.limits.maxDailyUserCents)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-[11px] text-slate-500">
              超时退回：{data.limits.defaultTimeoutMinutes} 分钟
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={refreshState}
                title="刷新数据并检查超时订单"
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-1.5 py-0.5 text-[11px] text-slate-600 hover:bg-slate-50"
              >
                <RefreshCw className="h-3 w-3" />
                刷新
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleResetSandbox}
                title="恢复初始 5 笔演示订单"
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-1.5 py-0.5 text-[11px] text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3 w-3" />
                重置沙盒
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Collapsible Limits Editor */}
      {showLimitsEditor && (
        <form
          onSubmit={handleSaveLimits}
          className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 shadow-xs"
        >
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-indigo-950">
                动态风控限额设置（实时生效）
              </h3>
              <p className="text-xs text-indigo-800/80">
                红线要求：单笔上限默认 50.00 虚拟元，防止变成大额交易；可现场修改后立即发起订单测试拦截效果。
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">单笔金额上限（虚拟元）</span>
              <input
                type="number"
                step="0.5"
                min="1"
                max="200"
                value={singleLimitYuan}
                onChange={(e) => setSingleLimitYuan(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">单人每日累计上限（虚拟元）</span>
              <input
                type="number"
                step="1"
                min="1"
                max="1000"
                value={dailyLimitYuan}
                onChange={(e) => setDailyLimitYuan(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">默认无人接单超时（分钟）</span>
              <input
                type="number"
                min="1"
                max="180"
                value={defaultTimeoutInput}
                onChange={(e) => setDefaultTimeoutInput(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium tabular-nums"
              />
            </label>
            <div className="flex items-end gap-2">
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
              >
                保存并立即生效
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Main 2-column grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left 7 cols: State Diagram + Active Orders Workbench */}
        <div className="space-y-5 lg:col-span-7">
          <StateDiagram
            activeStatus={selectedOrder?.status ?? null}
            activeOrderId={selectedOrder?.id ?? null}
          />

          {/* Orders Workbench */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="orders" tabIndex={-1} className="text-sm font-semibold text-slate-900">
                  互助订单
                </h2>
                <p className="text-xs text-slate-500">
                  选择订单查看流转记录，或处理接单、放款和争议。
                </p>
              </div>
              <div className="flex rounded-xl bg-slate-100 p-0.5 text-xs">
                {(
                  [
                    ["ALL", "全部"],
                    ["ACTIVE", "在途"],
                    ["DISPUTED", "争议"],
                    ["DONE", "已终结"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setOrderFilter(key)}
                    className={`rounded-lg px-2.5 py-1 font-medium transition ${
                      orderFilter === key
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {filteredOrders.length === 0 && (
                <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                  当前筛选条件下暂无订单
                </div>
              )}

              {filteredOrders.map((order) => {
                const requester = studentMap.get(order.requesterId);
                const helper = order.helperId ? studentMap.get(order.helperId) : null;
                const statusMeta = ORDER_STATUS_META[order.status];
                const isSelected = selectedOrder?.id === order.id;

                const defaultHelperId =
                  helperSelections[order.id] ??
                  data.students.find((s) => s.id !== order.requesterId)?.id ??
                  "STU-02";

                return (
                  <div
                    key={order.id}
                    onClick={() => setSelectedOrderId(order.id)}
                    className={`cursor-pointer rounded-xl border p-3.5 transition ${
                      isSelected
                        ? "border-sky-400 bg-sky-50/30 ring-2 ring-sky-100"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-slate-800">
                            {order.id}
                          </span>
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                            {order.category}
                          </span>
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${
                              TONE_BADGE_CLASS[statusMeta.tone]
                            }`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900">{order.title}</h3>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                          <span>
                            发单：<strong className="text-slate-700">{requester?.name}</strong>（{requester?.tuntunName}）
                          </span>
                          <span>
                            接单：
                            <strong className="text-slate-700">
                              {helper ? `${helper.name}（${helper.tuntunName}）` : "待匹配/接单"}
                            </strong>
                          </span>
                          <span>
                            路线：{order.pickupLocation} → {order.dropoffLocation}
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="tabular-nums text-lg font-bold text-slate-900">
                          {formatYuan(order.amountCents)}
                          <span className="ml-0.5 text-xs font-normal text-slate-500">积分</span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {formatTimeShort(order.createdAt)}
                        </div>
                      </div>
                    </div>

                    {/* Dispute banner if disputed or resolved */}
                    {order.dispute && (
                      <div className="mt-2.5 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs text-rose-900">
                        <div className="font-semibold">
                          ⚠️ 争议事由（由
                          {order.dispute.raisedBy === "REQUESTER" ? "发单方" : "接单方"}发起）：
                        </div>
                        <p className="mt-0.5 text-rose-800">{order.dispute.reason}</p>
                        {order.dispute.resolution && (
                          <div className="mt-1.5 border-t border-rose-200/80 pt-1.5 text-violet-900">
                            <strong>⚖️ 仲裁结果：</strong>
                            退回发单方 {formatYuan(order.dispute.resolution.requesterRefundCents)} ·
                            放款接单方 {formatYuan(order.dispute.resolution.helperReleaseCents)}（
                            {order.dispute.resolution.arbiterNote}）
                          </div>
                        )}
                      </div>
                    )}

                    {/* Action buttons based on state */}
                    <div
                      className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {order.status === "FROZEN" && (
                          <>
                            <select
                              value={defaultHelperId}
                              onChange={(e) =>
                                setHelperSelections((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.value,
                                }))
                              }
                              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700"
                              aria-label="选择接单虚拟同学"
                            >
                              {data.students
                                .filter((s) => s.id !== order.requesterId)
                                .slice(0, 12)
                                .map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name} ({s.tuntunName})
                                  </option>
                                ))}
                            </select>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runOrderAction(
                                  order.id,
                                  { action: "accept", helperId: defaultHelperId },
                                  `订单 ${order.id} 已由 ${
                                    studentMap.get(defaultHelperId)?.name ?? defaultHelperId
                                  } 接单，资金继续冻结在担保池。`
                                )
                              }
                              className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                            >
                              接单
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runOrderAction(
                                  order.id,
                                  { action: "timeout" },
                                  `已模拟超时：订单 ${order.id} 无人接单，冻结的 ${formatYuan(
                                    order.amountCents
                                  )} 积分已自动全额原路退回！`
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                            >
                              <FastForward className="h-3.5 w-3.5" />
                              模拟超时自动退回
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runOrderAction(
                                  order.id,
                                  { action: "cancel" },
                                  `发单方已取消订单 ${order.id}，积分全额退回。`
                                )
                              }
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                            >
                              取消订单
                            </button>
                          </>
                        )}

                        {order.status === "ACCEPTED" && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runOrderAction(
                                  order.id,
                                  { action: "deliver" },
                                  `订单 ${order.id} 已标记送达，等待发单方确认放款。`
                                )
                              }
                              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                            >
                              标记已送达
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setDisputeTargetOrder(order);
                                setDisputeRaisedBy("REQUESTER");
                                setDisputeReason("配送超时严重且沟通无响应，申请人工介入");
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              <AlertTriangle className="h-3.5 w-3.5" />
                              发起争议转人工
                            </button>
                          </>
                        )}

                        {order.status === "DELIVERED" && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runOrderAction(
                                  order.id,
                                  { action: "confirm" },
                                  `发单方已确认收货！担保池已放款 ${formatYuan(
                                    order.amountCents
                                  )} 积分给 ${helper?.name ?? "接单方"}。`
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              确认收货并放款
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setDisputeTargetOrder(order);
                                setDisputeRaisedBy("REQUESTER");
                                setDisputeReason("收到的物品与下单不符或存在破损，申请人工仲裁");
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              <AlertTriangle className="h-3.5 w-3.5" />
                              发起争议转人工
                            </button>
                          </>
                        )}

                        {order.status === "DISPUTED" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openArbitrationModal(order)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-700"
                          >
                            <Gavel className="h-3.5 w-3.5" />
                            进入人工仲裁裁决台
                          </button>
                        )}

                        {statusMeta.isTerminal && (
                          <span className="text-xs text-slate-400">
                            本单已清算终结 · 流水已归档
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setLedgerOrderFilter(order.id);
                          setBottomTab("ledger");
                          document.getElementById("records")?.scrollIntoView();
                        }}
                        className="text-xs font-medium text-sky-700 hover:underline"
                      >
                        查看本单流水 →
                      </button>
                    </div>

                    {/* Expanded timeline for selected order */}
                    {isSelected && (
                      <div className="mt-3 rounded-lg bg-slate-50 p-3">
                        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                          <Clock className="h-3.5 w-3.5" />
                          订单全生命周期流转记录（{order.timeline.length} 步）
                        </div>
                        <ol className="space-y-1.5">
                          {order.timeline.map((evt) => (
                            <li
                              key={evt.id}
                              className="flex flex-wrap items-baseline gap-x-2 text-xs text-slate-600"
                            >
                              <span className="font-mono text-[11px] text-slate-400">
                                {formatTimeShort(evt.timestamp)}
                              </span>
                              <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 ring-1 ring-slate-200">
                                {evt.fromStatus} → {evt.toStatus}
                              </span>
                              <span className="font-medium text-slate-800">{evt.actor}：</span>
                              <span>{evt.summary}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right 5 cols: Create Order + Wallets */}
        <div className="space-y-5 lg:col-span-5">
          {/* Create Order Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PlusCircle className="h-4 w-4 text-sky-600" />
                <h2 id="create" tabIndex={-1} className="text-sm font-semibold text-slate-900">
                  发起互助单
                </h2>
              </div>
            </div>

            {/* 1-click mentor demo presets */}
            <div className="mb-3 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setRequesterId("STU-01");
                  setCategory("带饭");
                  setTitle("梅园二食堂带一份牛肉拌面");
                  setPickupLocation("梅园二食堂");
                  setDropoffLocation("梅园1栋");
                  setAmountYuan("12");
                  setTimeoutMin("15");
                }}
                className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-medium text-sky-800 hover:bg-sky-100"
              >
                日常带饭 · 12 元
              </button>
              <button
                type="button"
                onClick={() => {
                  setRequesterId("STU-01");
                  setCategory("买日用品");
                  setTitle("测试超单笔 50 元红线拦截订单");
                  setPickupLocation("校外大超市");
                  setDropoffLocation("梅园1栋");
                  setAmountYuan("60");
                  setTimeoutMin("15");
                }}
                className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-800 hover:bg-rose-100"
              >
                超额测试 · 60 元
              </button>
              <button
                type="button"
                onClick={() => {
                  setRequesterId("STU-09");
                  setCategory("取快递");
                  setTitle("测试超时未接单自动退回（1分钟）");
                  setPickupLocation("湖滨快递站");
                  setDropoffLocation("湖滨1栋");
                  setAmountYuan("8");
                  setTimeoutMin("1");
                }}
                className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-100"
              >
                超时测试 · 8 元
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">发单虚拟同学</span>
                  <select
                    value={requesterId}
                    onChange={(e) => setRequesterId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-800"
                  >
                    {data.students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id} {s.name}（可用 {formatYuan(s.wallet.availableCents)}）
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-600">互助类别</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as TaskCategory)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-800"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {currentRequester && (
                <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>
                      {currentRequester.name} 可用{" "}
                      <strong className="tabular-nums text-emerald-700">
                        {formatYuan(currentRequester.wallet.availableCents)}
                      </strong>{" "}
                      · 冻结{" "}
                      <strong className="tabular-nums text-amber-700">
                        {formatYuan(currentRequester.wallet.frozenCents)}
                      </strong>
                    </span>
                    <span className="tabular-nums text-[11px] text-slate-500">
                      今日额度 {formatYuan(currentRequester.dailyUsedCents)} /{" "}
                      {formatYuan(data.limits.maxDailyUserCents)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-sky-500 transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (currentRequester.dailyUsedCents /
                              Math.max(1, data.limits.maxDailyUserCents)) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              <label className="block">
                <span className="text-xs font-medium text-slate-600">任务说明</span>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-sky-400 focus:outline-none"
                  placeholder="例如：梅园二食堂帮忙带份热干面"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">取件/购买点</span>
                  <input
                    type="text"
                    value={pickupLocation}
                    onChange={(e) => setPickupLocation(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">送达楼栋</span>
                  <input
                    type="text"
                    value={dropoffLocation}
                    onChange={(e) => setDropoffLocation(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">
                    跑腿费（虚拟积分 · 上限 {formatYuan(data.limits.maxSingleOrderCents)}）
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={amountYuan}
                    onChange={(e) => setAmountYuan(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold tabular-nums text-slate-900"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">无人接单自动退回（分钟）</span>
                  <input
                    type="number"
                    min="1"
                    max="180"
                    value={timeoutMin}
                    onChange={(e) => setTimeoutMin(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium tabular-nums text-slate-900"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                下单并冻结 {amountYuan || "0"} 虚拟积分进入担保池
              </button>
            </form>
          </div>

          {/* Virtual Student Wallets Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-600" />
                <h2 id="accounts" tabIndex={-1} className="text-sm font-semibold text-slate-900">
                  虚拟同学积分账户（{data.students.length} 人）
                </h2>
              </div>
              <div className="relative w-40">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={walletSearch}
                  onChange={(e) => setWalletSearch(e.target.value)}
                  placeholder="搜姓名/编号..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1 pl-7 pr-2 text-xs focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="max-h-[340px] overflow-y-auto rounded-xl border border-slate-100">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-[11px] text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">虚拟同学</th>
                    <th className="px-2 py-2 text-right font-medium">可用</th>
                    <th className="px-2 py-2 text-right font-medium">冻结</th>
                    <th className="px-3 py-2 text-right font-medium">今日已用</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredWallets.map((s) => {
                    const changed =
                      s.wallet.availableCents !== s.wallet.initialCents ||
                      s.wallet.frozenCents > 0;
                    return (
                      <tr key={s.id} className={changed ? "bg-sky-50/40" : "bg-white"}>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                              style={{ backgroundColor: s.avatarBg }}
                            >
                              {s.name.slice(0, 1)}
                            </span>
                            <div>
                              <div className="font-semibold text-slate-800">{s.name}</div>
                              <div className="text-[10px] text-slate-400">
                                {s.id} · {s.building}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-2 text-right font-mono font-semibold tabular-nums text-emerald-700">
                          {formatYuan(s.wallet.availableCents)}
                        </td>
                        <td
                          className={`px-2 py-2 text-right font-mono font-semibold tabular-nums ${
                            s.wallet.frozenCents > 0 ? "text-amber-700" : "text-slate-400"
                          }`}
                        >
                          {formatYuan(s.wallet.frozenCents)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-500">
                          {formatYuan(s.dailyUsedCents)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Full-Width Ledger & 4-Way Reconciliation Section */}
      <section id="records" tabIndex={-1} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setBottomTab("ledger")}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                bottomTab === "ledger"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              复式账目流水（{filteredLedger.length}）
            </button>
            <button
              type="button"
              onClick={() => setBottomTab("reconciliation")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                bottomTab === "reconciliation"
                  ? "bg-emerald-700 text-white"
                  : "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              四维实时对账校验报告（{data.reconciliation.isBalanced ? "全通过" : "异常"}）
            </button>
          </div>

          {bottomTab === "ledger" && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={ledgerOrderFilter}
                onChange={(e) => setLedgerOrderFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="ALL">全部订单流水</option>
                {data.escrowOrders.map((o) => (
                  <option key={o.id} value={o.id}>
                    仅看 {o.id}
                  </option>
                ))}
              </select>

              <select
                value={ledgerTypeFilter}
                onChange={(e) => setLedgerTypeFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="ALL">全部资金类型</option>
                {Object.entries(LEDGER_TYPE_META).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                导出 CSV 账单
              </button>
            </div>
          )}
        </div>

        {bottomTab === "ledger" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead className="bg-slate-50 text-[11px] text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">流水号</th>
                  <th className="px-3 py-2 font-medium">时间</th>
                  <th className="px-3 py-2 font-medium">订单号</th>
                  <th className="px-3 py-2 font-medium">类型</th>
                  <th className="px-3 py-2 font-medium">借方（转出）→ 贷方（转入）</th>
                  <th className="px-3 py-2 text-right font-medium">金额（积分）</th>
                  <th className="px-3 py-2 text-right font-medium">托管池余额</th>
                  <th className="px-3 py-2 font-medium">余额快照 &amp; 备注</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLedger.map((entry) => {
                  const meta = LEDGER_TYPE_META[entry.type];
                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-slate-700">
                        {entry.id}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-500">
                        {formatTimeShort(entry.timestamp)}
                      </td>
                      <td className="px-3 py-2.5 font-mono font-semibold text-sky-700">
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(entry.orderId)}
                          className="hover:underline"
                        >
                          {entry.orderId}
                        </button>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${
                            TONE_BADGE_CLASS[meta.tone]
                          }`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        <span>{entry.fromAccountLabel}</span>
                        <span className="mx-1.5 text-slate-400">→</span>
                        <span className="font-medium text-slate-900">{entry.toAccountLabel}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-slate-900">
                        {formatYuan(entry.amountCents)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-700">
                        {formatYuan(entry.escrowPoolAfterCents)}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="text-slate-700">{entry.note}</div>
                        <div className="text-[11px] text-slate-400">{entry.balanceSnapshot}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs text-emerald-900">
              <strong>实时复式对账说明：</strong>
              所有金额底层采用整数「分」精度存储，彻底消除浮点数精度误差。每次状态流转完成后，系统自动执行以下 4 项硬性恒等式校验与全量流水重放，确保每一分虚拟积分都有源可查、账实绝对一致。
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">校验项</th>
                    <th className="px-3 py-2.5 text-right font-medium">理论预期值</th>
                    <th className="px-3 py-2.5 text-right font-medium">实时核对值</th>
                    <th className="px-3 py-2.5 text-right font-medium">差额</th>
                    <th className="px-3 py-2.5 text-center font-medium">状态</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.reconciliation.checks.map((chk) => (
                    <tr key={chk.key}>
                      <td className="px-3 py-3 font-medium text-slate-800">{chk.label}</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                        {formatYuan(chk.expectedCents)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-900">
                        {formatYuan(chk.actualCents)}
                      </td>
                      <td
                        className={`px-3 py-3 text-right font-mono font-bold tabular-nums ${
                          chk.diffCents === 0 ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {formatYuan(chk.diffCents)}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            chk.passed
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {chk.passed ? "✓ 通过" : "✗ 异常"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Modal 1: Raise Dispute */}
      {disputeTargetOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                发起争议转人工仲裁（{disputeTargetOrder.id}）
              </h3>
              <button
                type="button"
                onClick={() => setDisputeTargetOrder(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-3 text-xs text-slate-500">
              发起争议后，订单担保金{" "}
              <strong className="text-slate-800">
                {formatYuan(disputeTargetOrder.amountCents)} 积分
              </strong>{" "}
              将保持锁定在平台托管池，暂停自动放款，转交人工仲裁员处理。
            </p>
            <form onSubmit={submitDispute} className="space-y-3">
              <div className="flex gap-2">
                {(
                  [
                    ["REQUESTER", "发单方发起"],
                    ["HELPER", "接单方发起"],
                  ] as const
                ).map(([role, label]) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setDisputeRaisedBy(role)}
                    className={`flex-1 rounded-xl border py-2 text-xs font-semibold ${
                      disputeRaisedBy === role
                        ? "border-rose-400 bg-rose-50 text-rose-800"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">争议说明</span>
                <textarea
                  required
                  rows={3}
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs focus:border-rose-400 focus:outline-none"
                />
              </label>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDisputeTargetOrder(null)}
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  确认锁定并转人工
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Manual Arbitration */}
      {arbTargetOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Gavel className="h-5 w-5 text-violet-600" />
                <h3 className="text-base font-bold text-slate-900">
                  人工争议仲裁台（{arbTargetOrder.id}）
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setArbTargetOrder(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
              <div>
                <strong>互助单：</strong>
                {arbTargetOrder.title}（托管金额{" "}
                <strong className="text-violet-700">
                  {formatYuan(arbTargetOrder.amountCents)} 积分
                </strong>
                ）
              </div>
              <div className="mt-1 text-rose-700">
                <strong>争议原因：</strong>
                {arbTargetOrder.dispute?.reason}
              </div>
            </div>

            <form onSubmit={submitArbitration} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ["REFUND_REQUESTER", "全额退回发单方"],
                    ["RELEASE_HELPER", "全额放款接单方"],
                    ["SPLIT", "按比例拆分结算"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setArbType(key)}
                    className={`rounded-xl border px-2 py-2.5 text-xs font-semibold transition ${
                      arbType === key
                        ? "border-violet-500 bg-violet-50 text-violet-900"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {arbType === "SPLIT" && (
                <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-violet-900">
                      放款给接单方（{studentMap.get(arbTargetOrder.helperId ?? "")?.name}）：
                    </span>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max={(arbTargetOrder.amountCents - 50) / 100}
                      value={arbHelperYuan}
                      onChange={(e) => setArbHelperYuan(e.target.value)}
                      className="w-24 rounded-lg border border-violet-300 bg-white px-2 py-1 text-right font-mono font-bold text-violet-900"
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-slate-600">
                    <span>
                      自动退回发单方（{studentMap.get(arbTargetOrder.requesterId)?.name}）：
                    </span>
                    <strong className="font-mono text-slate-900">
                      {formatYuan(
                        Math.max(0, arbTargetOrder.amountCents - yuanToCents(Number(arbHelperYuan || 0)))
                      )}{" "}
                      积分
                    </strong>
                  </div>
                </div>
              )}

              <label className="block">
                <span className="text-xs font-medium text-slate-700">仲裁裁决说明（写入账目流水）</span>
                <textarea
                  required
                  rows={2}
                  value={arbNote}
                  onChange={(e) => setArbNote(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs focus:border-violet-400 focus:outline-none"
                />
              </label>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setArbTargetOrder(null)}
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
                >
                  确认裁决并立即清算
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
