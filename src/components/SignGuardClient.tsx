"use client";

import { useMemo, useState } from "react";
import { AlertCircle, Code2, FileJson, Lock, Shield, Trash2 } from "lucide-react";
import { decodePayload, type InputMode } from "@/lib/decoder";
import { SUPPORTED_CHAINS } from "@/lib/known-addresses";
import { analyzeSignature } from "@/lib/risk";
import { CALLDATA_SAMPLES, SAMPLE_PAYLOADS, type SamplePayload } from "@/lib/samples";
import { VerdictCard } from "./VerdictCard";
import { BreakdownPanels } from "./BreakdownPanels";

const RISK_DOT: Record<SamplePayload["expectedRisk"], string> = {
  Safe: "bg-emerald-400",
  "High Risk": "bg-orange-400",
  Critical: "bg-red-500",
};

export function SignGuardClient() {
  const [mode, setMode] = useState<InputMode>("eip712");
  const [input, setInput] = useState<string>(SAMPLE_PAYLOADS[1].payload);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(SAMPLE_PAYLOADS[1].id);
  const [calldataChainId, setCalldataChainId] = useState<number>(1);

  const analysis = useMemo(() => {
    if (!input.trim()) return null;
    const decoded = decodePayload(mode, input, mode === "calldata" ? calldataChainId : undefined);
    if (!decoded.ok) {
      return { ok: false as const, error: decoded.error };
    }
    const risk = analyzeSignature(decoded.data);
    return { ok: true as const, decoded: decoded.data, risk };
  }, [mode, input, calldataChainId]);

  const handleLoadSample = (sample: SamplePayload) => {
    setMode(sample.mode);
    setInput(sample.payload);
    setActiveSampleId(sample.id);
    if (sample.chainIdHint) {
      setCalldataChainId(sample.chainIdHint);
    }
  };

  const handleTabSwitch = (nextMode: InputMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setActiveSampleId(null);
    if (nextMode === "calldata" && input.trim().startsWith("{")) {
      setInput(CALLDATA_SAMPLES[0].payload);
      setActiveSampleId(CALLDATA_SAMPLES[0].id);
      if (CALLDATA_SAMPLES[0].chainIdHint) {
        setCalldataChainId(CALLDATA_SAMPLES[0].chainIdHint);
      }
    } else if (nextMode === "eip712" && input.trim().startsWith("0x")) {
      setInput(SAMPLE_PAYLOADS[1].payload);
      setActiveSampleId(SAMPLE_PAYLOADS[1].id);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 shadow-inner">
            <Shield className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                SignGuard
              </h1>
              <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                Should I Sign This?
              </span>
            </div>
            <p className="text-xs text-slate-400 sm:text-sm">
              Privacy-first EIP-712, Permit, Permit2 &amp; Calldata Decoder
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 self-start rounded-full border border-emerald-500/25 bg-emerald-950/30 px-3.5 py-1.5 text-xs text-emerald-300 sm:self-auto">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>Processed locally in your browser — nothing leaves your device.</span>
        </div>
      </header>

      {/* Try Sample Payloads Strip */}
      <section className="mb-5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Try Sample Payloads
          </span>
          <span className="text-[11px] text-slate-500">One-click presets · 100% offline</span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {SAMPLE_PAYLOADS.map((sample) => {
            const isActive = activeSampleId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleLoadSample(sample)}
                className={`group flex flex-col items-start rounded-xl border p-3 text-left transition ${
                  isActive
                    ? "border-emerald-500/60 bg-slate-900 ring-1 ring-emerald-500/30"
                    : "border-slate-800 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-900"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-100">
                    {sample.shortLabel}
                  </span>
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${RISK_DOT[sample.expectedRisk]}`}
                    title={sample.expectedRisk}
                  />
                </div>
                <span className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-400">
                  {sample.description}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Dual-Mode Input Card */}
      <section className="mb-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => handleTabSwitch("eip712")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === "eip712"
                  ? "bg-slate-800 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <FileJson className="h-3.5 w-3.5" />
              EIP-712 JSON
            </button>
            <button
              type="button"
              onClick={() => handleTabSwitch("calldata")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === "calldata"
                  ? "bg-slate-800 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              Raw Calldata (0x...)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mode === "calldata" && (
              <>
                <select
                  aria-label="Network for explorer links"
                  value={calldataChainId}
                  onChange={(e) => setCalldataChainId(Number(e.target.value))}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                >
                  {Object.values(SUPPORTED_CHAINS).map((c) => (
                    <option key={c.chainId} value={c.chainId}>
                      {c.name} ({c.chainId})
                    </option>
                  ))}
                </select>
                {CALLDATA_SAMPLES.map((cs) => (
                  <button
                    key={cs.id}
                    type="button"
                    onClick={() => handleLoadSample(cs)}
                    className="rounded-lg border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
                  >
                    {cs.shortLabel}
                  </button>
                ))}
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setInput("");
                setActiveSampleId(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-400 transition hover:border-slate-700 hover:text-slate-200"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </div>

        <textarea
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setActiveSampleId(null);
          }}
          spellCheck={false}
          rows={mode === "eip712" ? 10 : 5}
          placeholder={
            mode === "eip712"
              ? 'Paste eth_signTypedData_v4 JSON here ({ "domain": ..., "types": ..., "primaryType": ..., "message": ... })'
              : "Paste raw hex calldata here (0x095ea7b3... for ERC-20 approve, permit, Permit2 permit/permitBatch)"
          }
          className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3.5 font-mono text-xs leading-relaxed text-slate-100 placeholder:text-slate-600 focus:border-emerald-500/60 focus:outline-none focus:ring-1 focus:ring-emerald-500/30"
        />
      </section>

      {/* Results Area */}
      <main className="flex-1 space-y-5">
        {!analysis && (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
            Paste an EIP-712 JSON payload or raw hex calldata above — or click one of the 4 sample
            presets — to inspect it locally.
          </div>
        )}

        {analysis && !analysis.ok && (
          <div className="flex items-start gap-3 rounded-2xl border border-red-500/40 bg-red-950/20 p-5 text-sm text-red-200">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
            <div>
              <h2 className="font-semibold text-red-100">Could not decode payload</h2>
              <p className="mt-1 text-xs leading-relaxed text-red-200/90">{analysis.error}</p>
            </div>
          </div>
        )}

        {analysis && analysis.ok && (
          <>
            <VerdictCard decoded={analysis.decoded} risk={analysis.risk} />
            <BreakdownPanels decoded={analysis.decoded} risk={analysis.risk} />
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-10 border-t border-slate-900 pt-5 text-center text-xs text-slate-500">
        SignGuard · Zero wallet connection · Zero backend · Zero API keys · Local{" "}
        <span className="font-mono text-slate-400">viem</span> decoding only. Heuristic tool —
        always verify contract source and domain before signing.
      </footer>
    </div>
  );
}
