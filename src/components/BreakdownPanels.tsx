"use client";

import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  ShieldAlert,
} from "lucide-react";
import type { DecodedSignature } from "@/lib/decoder";
import type { FlagSeverity, RiskAssessment } from "@/lib/risk";

interface BreakdownPanelsProps {
  decoded: DecodedSignature;
  risk: RiskAssessment;
}

const SEVERITY_STYLES: Record<
  FlagSeverity,
  { badge: string; border: string; icon: typeof Info }
> = {
  critical: {
    badge: "bg-red-500/20 text-red-300 border-red-500/40",
    border: "border-red-500/30 bg-red-950/15",
    icon: AlertOctagon,
  },
  high: {
    badge: "bg-orange-500/20 text-orange-300 border-orange-500/40",
    border: "border-orange-500/30 bg-orange-950/15",
    icon: ShieldAlert,
  },
  medium: {
    badge: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    border: "border-amber-500/30 bg-amber-950/15",
    icon: AlertTriangle,
  },
  info: {
    badge: "bg-sky-500/20 text-sky-300 border-sky-500/40",
    border: "border-sky-500/30 bg-sky-950/15",
    icon: Info,
  },
};

export function BreakdownPanels({ decoded, risk }: BreakdownPanelsProps) {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Red Flag Checklist */}
      <section className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
            Red Flag Checklist
          </h3>
          <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-mono text-slate-300">
            {risk.redFlags.length} {risk.redFlags.length === 1 ? "signal" : "signals"}
          </span>
        </div>

        {risk.redFlags.length === 0 ? (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-950/15 p-4 text-sm text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <div>
              <p className="font-medium">No drainer patterns or red flags detected.</p>
              <p className="mt-1 text-xs text-emerald-300/80">
                Still double-check the website URL and confirm you initiated this request.
              </p>
            </div>
          </div>
        ) : (
          <ul className="space-y-3">
            {risk.redFlags.map((flag) => {
              const s = SEVERITY_STYLES[flag.severity];
              const FlagIcon = s.icon;
              return (
                <li
                  key={flag.id}
                  className={`rounded-xl border p-3.5 ${s.border}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-medium text-sm text-slate-100">
                      <FlagIcon className="h-4 w-4 shrink-0" />
                      <span>{flag.title}</span>
                    </div>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${s.badge}`}
                    >
                      {flag.severity}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    {flag.explanation}
                  </p>
                  {flag.explorerUrl && (
                    <a
                      href={flag.explorerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300"
                    >
                      Inspect address on block explorer
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Domain Info */}
      <section className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-200">
          Domain Info
        </h3>
        <dl className="space-y-3 text-sm">
          <div className="flex flex-col gap-0.5 border-b border-slate-800/80 pb-2.5">
            <dt className="text-xs text-slate-400">Domain Name</dt>
            <dd className="font-medium text-slate-100">
              {decoded.domain.name ?? <span className="text-slate-500">Not specified</span>}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5 border-b border-slate-800/80 pb-2.5">
            <dt className="text-xs text-slate-400">Version</dt>
            <dd className="font-mono text-xs text-slate-200">
              {decoded.domain.version ?? <span className="text-slate-500">Not specified</span>}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5 border-b border-slate-800/80 pb-2.5">
            <dt className="text-xs text-slate-400">Chain</dt>
            <dd className="flex items-center gap-2 text-slate-100">
              {decoded.domain.chainId ? (
                <>
                  <span className="font-medium">{decoded.domain.chainName}</span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-slate-400">
                    ID {decoded.domain.chainId}
                  </span>
                </>
              ) : (
                <span className="text-amber-300 text-xs font-medium">
                  Missing chainId
                </span>
              )}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-xs text-slate-400">Verifying Contract</dt>
            <dd className="break-all font-mono text-xs text-slate-200">
              {decoded.domain.verifyingContract ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <a
                      href={decoded.domain.verifyingContractExplorerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 break-all"
                    >
                      {decoded.domain.verifyingContract}
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </div>
                  {decoded.domain.verifyingContractLabel && (
                    <span className="inline-block rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-sans font-medium text-emerald-300">
                      {decoded.domain.verifyingContractLabel}
                    </span>
                  )}
                </div>
              ) : (
                <span className="font-sans text-xs text-slate-500">
                  {decoded.mode === "eip712" ? "Missing verifyingContract" : "Not included in raw calldata"}
                </span>
              )}
            </dd>
          </div>
        </dl>
      </section>

      {/* Decoded Parameters Table */}
      <section className="lg:col-span-12 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
            Decoded Parameters
          </h3>
          {decoded.primaryType && (
            <span className="font-mono text-xs text-slate-400">
              primaryType: <strong className="text-slate-200">{decoded.primaryType}</strong>
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Field</th>
                <th className="py-2.5 font-medium">Decoded Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {decoded.params.map((param, idx) => (
                <tr key={`${param.label}-${idx}`} className="align-top">
                  <td className="whitespace-nowrap py-3 pr-4 text-xs font-medium text-slate-400">
                    {param.label}
                  </td>
                  <td className="py-3 font-mono text-xs text-slate-100 break-all">
                    <div className="flex flex-wrap items-center gap-2">
                      {param.isAddress && param.explorerUrl ? (
                        <a
                          href={param.explorerUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 break-all"
                        >
                          {param.value}
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ) : (
                        <span>{param.value}</span>
                      )}
                      {param.badge && (
                        <span
                          className={`rounded-md border px-2 py-0.5 font-sans text-[11px] font-semibold ${
                            param.badge.includes("UNLIMITED") || param.badge.includes("ZERO")
                              ? "border-red-500/40 bg-red-500/15 text-red-300"
                              : "border-slate-700 bg-slate-800 text-slate-300"
                          }`}
                        >
                          {param.badge}
                        </span>
                      )}
                    </div>
                    {param.rawValue && param.rawValue !== param.value && (
                      <div className="mt-1 text-[11px] text-slate-500">
                        raw: {param.rawValue}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
