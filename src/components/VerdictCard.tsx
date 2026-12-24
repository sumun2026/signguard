"use client";

import { useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  Copy,
  Download,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { DecodedSignature } from "@/lib/decoder";
import type { RiskAssessment, RiskVerdict } from "@/lib/risk";
import { generateMarkdownReport, generatePlainTextSummary } from "@/lib/report";

interface VerdictCardProps {
  decoded: DecodedSignature;
  risk: RiskAssessment;
}

const VERDICT_STYLES: Record<
  RiskVerdict,
  {
    border: string;
    bg: string;
    badgeBg: string;
    badgeText: string;
    barColor: string;
    label: string;
    icon: typeof ShieldCheck;
  }
> = {
  Safe: {
    border: "border-emerald-500/40",
    bg: "bg-emerald-950/20",
    badgeBg: "bg-emerald-500/15 border-emerald-500/40",
    badgeText: "text-emerald-300",
    barColor: "bg-emerald-400",
    label: "Safe",
    icon: ShieldCheck,
  },
  Caution: {
    border: "border-amber-500/40",
    bg: "bg-amber-950/20",
    badgeBg: "bg-amber-500/15 border-amber-500/40",
    badgeText: "text-amber-300",
    barColor: "bg-amber-400",
    label: "Caution",
    icon: AlertTriangle,
  },
  "High Risk": {
    border: "border-orange-500/50",
    bg: "bg-orange-950/25",
    badgeBg: "bg-orange-500/15 border-orange-500/40",
    badgeText: "text-orange-300",
    barColor: "bg-orange-400",
    label: "High Risk",
    icon: ShieldAlert,
  },
  Critical: {
    border: "border-red-500/60",
    bg: "bg-red-950/30",
    badgeBg: "bg-red-500/20 border-red-500/50",
    badgeText: "text-red-300",
    barColor: "bg-red-500",
    label: "Critical Drainer Pattern",
    icon: AlertOctagon,
  },
};

export function VerdictCard({ decoded, risk }: VerdictCardProps) {
  const [copied, setCopied] = useState(false);
  const style = VERDICT_STYLES[risk.verdict];
  const Icon = style.icon;

  const handleCopySummary = async () => {
    const text = generatePlainTextSummary(decoded, risk);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback if clipboard API is unavailable
    }
  };

  const handleDownloadMarkdown = () => {
    const md = generateMarkdownReport(decoded, risk);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `signguard-report-${decoded.kind.toLowerCase()}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      className={`rounded-2xl border ${style.border} ${style.bg} p-5 sm:p-6 shadow-lg shadow-black/30`}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide uppercase ${style.badgeBg} ${style.badgeText}`}
            >
              <Icon className="h-3.5 w-3.5" />
              {style.label}
            </span>
            <span className="rounded-full border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-slate-300">
              {decoded.kindLabel}
            </span>
          </div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            What This Actually Does
          </h2>
          <p className="text-base sm:text-lg font-medium leading-relaxed text-slate-50">
            {risk.summary}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-start sm:items-end gap-2">
          <div className="text-xs uppercase tracking-wider text-slate-400">Risk Score</div>
          <div className="flex items-baseline gap-1 font-mono">
            <span className={`text-3xl font-bold ${style.badgeText}`}>{risk.score}</span>
            <span className="text-sm text-slate-500">/100</span>
          </div>
          <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-300 ${style.barColor}`}
              style={{ width: `${Math.max(4, risk.score)}%` }}
            />
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-800/80 pt-4">
        <button
          type="button"
          onClick={handleCopySummary}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied Summary" : "Copy Summary"}
        </button>
        <button
          type="button"
          onClick={handleDownloadMarkdown}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
        >
          <Download className="h-3.5 w-3.5" />
          Download Markdown Report (.md)
        </button>
      </div>
    </section>
  );
}
