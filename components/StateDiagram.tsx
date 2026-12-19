"use client";

import React from "react";
import { Download } from "lucide-react";
import type { OrderStatus } from "@/lib/types";

interface StateDiagramProps {
  activeStatus?: OrderStatus | null;
  activeOrderId?: string | null;
}

interface NodeSpec {
  id: OrderStatus;
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  sub: string;
  baseFill: string;
  baseStroke: string;
  activeFill: string;
  activeStroke: string;
  textColor: string;
}

const NODES: NodeSpec[] = [
  {
    id: "FROZEN",
    x: 24,
    y: 122,
    w: 132,
    h: 56,
    title: "下单冻结",
    sub: "FROZEN · 扣可用入池",
    baseFill: "#FFFBEB",
    baseStroke: "#F59E0B",
    activeFill: "#FEF3C7",
    activeStroke: "#D97706",
    textColor: "#92400E",
  },
  {
    id: "TIMEOUT_REFUNDED",
    x: 24,
    y: 228,
    w: 132,
    h: 52,
    title: "超时自动退回",
    sub: "TIMEOUT_REFUNDED",
    baseFill: "#F8FAFC",
    baseStroke: "#94A3B8",
    activeFill: "#E2E8F0",
    activeStroke: "#334155",
    textColor: "#334155",
  },
  {
    id: "CANCELLED_REFUNDED",
    x: 24,
    y: 20,
    w: 132,
    h: 50,
    title: "发单取消退回",
    sub: "CANCELLED_REFUNDED",
    baseFill: "#F8FAFC",
    baseStroke: "#94A3B8",
    activeFill: "#E2E8F0",
    activeStroke: "#334155",
    textColor: "#334155",
  },
  {
    id: "ACCEPTED",
    x: 214,
    y: 122,
    w: 132,
    h: 56,
    title: "已接单配送中",
    sub: "ACCEPTED · 资金托管",
    baseFill: "#EFF6FF",
    baseStroke: "#3B82F6",
    activeFill: "#DBEAFE",
    activeStroke: "#1D4ED8",
    textColor: "#1E40AF",
  },
  {
    id: "DELIVERED",
    x: 404,
    y: 122,
    w: 132,
    h: 56,
    title: "已送达待确认",
    sub: "DELIVERED · 待验货",
    baseFill: "#EEF2FF",
    baseStroke: "#6366F1",
    activeFill: "#E0E7FF",
    activeStroke: "#4338CA",
    textColor: "#3730A3",
  },
  {
    id: "SETTLED",
    x: 594,
    y: 122,
    w: 144,
    h: 56,
    title: "确认收货放款",
    sub: "SETTLED · 放款接单方",
    baseFill: "#ECFDF5",
    baseStroke: "#10B981",
    activeFill: "#D1FAE5",
    activeStroke: "#047857",
    textColor: "#065F46",
  },
  {
    id: "DISPUTED",
    x: 310,
    y: 228,
    w: 146,
    h: 54,
    title: "争议转人工仲裁",
    sub: "DISPUTED · 暂停放款",
    baseFill: "#FFF1F2",
    baseStroke: "#F43F5E",
    activeFill: "#FFE4E6",
    activeStroke: "#BE123C",
    textColor: "#9F1239",
  },
  {
    id: "RESOLVED_REFUND",
    x: 530,
    y: 204,
    w: 208,
    h: 34,
    title: "仲裁完结 · 全额退回发单方",
    sub: "RESOLVED_REFUND",
    baseFill: "#F5F3FF",
    baseStroke: "#8B5CF6",
    activeFill: "#EDE9FE",
    activeStroke: "#6D28D9",
    textColor: "#5B21B6",
  },
  {
    id: "RESOLVED_RELEASE",
    x: 530,
    y: 246,
    w: 208,
    h: 34,
    title: "仲裁完结 · 全额放款接单方",
    sub: "RESOLVED_RELEASE",
    baseFill: "#F5F3FF",
    baseStroke: "#8B5CF6",
    activeFill: "#EDE9FE",
    activeStroke: "#6D28D9",
    textColor: "#5B21B6",
  },
  {
    id: "RESOLVED_SPLIT",
    x: 530,
    y: 288,
    w: 208,
    h: 34,
    title: "仲裁完结 · 按比例拆分结算",
    sub: "RESOLVED_SPLIT",
    baseFill: "#F5F3FF",
    baseStroke: "#8B5CF6",
    activeFill: "#EDE9FE",
    activeStroke: "#6D28D9",
    textColor: "#5B21B6",
  },
];

export function StateDiagram({ activeStatus, activeOrderId }: StateDiagramProps) {
  const svgRef = React.useRef<SVGSVGElement | null>(null);

  const handleDownloadSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const raw = serializer.serializeToString(svgRef.current);
    const blob = new Blob([raw], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "order-13-escrow-state-diagram.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            订单状态流转图
          </h2>
          <p className="text-xs text-slate-500">
            {activeOrderId
              ? `当前追踪订单：${activeOrderId}（状态：${activeStatus}）`
              : "选择下方订单，追踪当前节点和积分流向。"}
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadSvg}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
        >
          <Download className="h-3.5 w-3.5" />
          导出状态图 SVG
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-100 bg-slate-50/70 p-2">
        <svg
          ref={svgRef}
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 760 338"
          className="h-auto w-full min-w-[520px]"
          role="img"
          aria-label="互助单担保结算状态流转图"
        >
          <defs>
            <marker
              id="arrow-slate"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748B" />
            </marker>
            <marker
              id="arrow-rose"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#E11D48" />
            </marker>
            <marker
              id="arrow-violet"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#7C3AED" />
            </marker>
            <marker
              id="arrow-emerald"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669" />
            </marker>
          </defs>

          {/* Main happy path edges */}
          <line
            x1="156"
            y1="150"
            x2="210"
            y2="150"
            stroke="#64748B"
            strokeWidth="2"
            markerEnd="url(#arrow-slate)"
          />
          <text x="183" y="142" textAnchor="middle" fontSize="10" fill="#475569">
            接单
          </text>

          <line
            x1="346"
            y1="150"
            x2="400"
            y2="150"
            stroke="#64748B"
            strokeWidth="2"
            markerEnd="url(#arrow-slate)"
          />
          <text x="373" y="142" textAnchor="middle" fontSize="10" fill="#475569">
            送达
          </text>

          <line
            x1="536"
            y1="150"
            x2="590"
            y2="150"
            stroke="#059669"
            strokeWidth="2.2"
            markerEnd="url(#arrow-emerald)"
          />
          <text x="563" y="142" textAnchor="middle" fontSize="10" fontWeight="600" fill="#047857">
            确认放款
          </text>

          {/* Timeout & Cancel from FROZEN */}
          <line
            x1="90"
            y1="178"
            x2="90"
            y2="224"
            stroke="#64748B"
            strokeWidth="1.8"
            strokeDasharray="4 3"
            markerEnd="url(#arrow-slate)"
          />
          <text x="98" y="206" fontSize="10" fill="#475569">
            超时未接单
          </text>

          <line
            x1="90"
            y1="122"
            x2="90"
            y2="74"
            stroke="#64748B"
            strokeWidth="1.6"
            strokeDasharray="4 3"
            markerEnd="url(#arrow-slate)"
          />
          <text x="98" y="102" fontSize="10" fill="#475569">
            主动取消
          </text>

          {/* Dispute edges from ACCEPTED and DELIVERED */}
          <path
            d="M 280 178 L 280 205 L 352 205 L 352 224"
            fill="none"
            stroke="#E11D48"
            strokeWidth="1.8"
            markerEnd="url(#arrow-rose)"
          />
          <path
            d="M 470 178 L 470 205 L 412 205 L 412 224"
            fill="none"
            stroke="#E11D48"
            strokeWidth="1.8"
            markerEnd="url(#arrow-rose)"
          />
          <text x="382" y="198" textAnchor="middle" fontSize="10" fontWeight="600" fill="#BE123C">
            发起争议（冻结锁定）
          </text>

          {/* Arbitration resolution branches */}
          <path
            d="M 456 244 L 494 244 L 494 221 L 526 221"
            fill="none"
            stroke="#7C3AED"
            strokeWidth="1.8"
            markerEnd="url(#arrow-violet)"
          />
          <path
            d="M 456 255 L 494 255 L 494 263 L 526 263"
            fill="none"
            stroke="#7C3AED"
            strokeWidth="1.8"
            markerEnd="url(#arrow-violet)"
          />
          <path
            d="M 456 266 L 494 266 L 494 305 L 526 305"
            fill="none"
            stroke="#7C3AED"
            strokeWidth="1.8"
            markerEnd="url(#arrow-violet)"
          />
          <rect x="462" y="220" width="28" height="15" rx="4" fill="#F8FAFC" />
          <text x="476" y="231" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#6D28D9">
            仲裁
          </text>

          {/* State nodes */}
          {NODES.map((node) => {
            const isActive = activeStatus === node.id;
            const isCompact = node.h <= 36;
            return (
              <g key={node.id}>
                {isActive && (
                  <rect
                    x={node.x - 4}
                    y={node.y - 4}
                    width={node.w + 8}
                    height={node.h + 8}
                    rx="14"
                    fill="none"
                    stroke={node.activeStroke}
                    strokeWidth="2.5"
                    strokeDasharray="5 3"
                  />
                )}
                <rect
                  x={node.x}
                  y={node.y}
                  width={node.w}
                  height={node.h}
                  rx="10"
                  fill={isActive ? node.activeFill : node.baseFill}
                  stroke={isActive ? node.activeStroke : node.baseStroke}
                  strokeWidth={isActive ? "2.4" : "1.5"}
                />
                {isCompact ? (
                  <text
                    x={node.x + node.w / 2}
                    y={node.y + 21}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight={isActive ? "700" : "600"}
                    fill={node.textColor}
                  >
                    {node.title}
                  </text>
                ) : (
                  <>
                    <text
                      x={node.x + node.w / 2}
                      y={node.y + 24}
                      textAnchor="middle"
                      fontSize="12.5"
                      fontWeight="700"
                      fill={node.textColor}
                    >
                      {node.title}
                    </text>
                    <text
                      x={node.x + node.w / 2}
                      y={node.y + 42}
                      textAnchor="middle"
                      fontSize="9.5"
                      fill="#475569"
                    >
                      {node.sub}
                    </text>
                  </>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
