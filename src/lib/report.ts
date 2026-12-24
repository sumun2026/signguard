import type { DecodedSignature } from "./decoder";
import type { RiskAssessment } from "./risk";

export function generatePlainTextSummary(
  decoded: DecodedSignature,
  risk: RiskAssessment
): string {
  const lines: string[] = [
    `SignGuard Verdict: ${risk.verdict.toUpperCase()} (Risk Score: ${risk.score}/100)`,
    `Type: ${decoded.kindLabel}`,
    `What This Does: ${risk.summary}`,
  ];

  if (decoded.domain.chainName) {
    lines.push(`Network: ${decoded.domain.chainName} (Chain ID: ${decoded.domain.chainId ?? "Unknown"})`);
  }
  if (decoded.spender) {
    lines.push(
      `Spender: ${decoded.spender}${decoded.spenderLabel ? ` (${decoded.spenderLabel})` : " (Unknown)"}`
    );
  }
  if (risk.redFlags.length > 0) {
    lines.push("Red Flags:");
    for (const flag of risk.redFlags) {
      lines.push(`- [${flag.severity.toUpperCase()}] ${flag.title}: ${flag.explanation}`);
    }
  } else {
    lines.push("Red Flags: None detected.");
  }

  return lines.join("\n");
}

export function generateMarkdownReport(
  decoded: DecodedSignature,
  risk: RiskAssessment
): string {
  const lines: string[] = [
    "# SignGuard Signature Analysis Report",
    "",
    `**Verdict:** ${risk.verdict} (${risk.score}/100)`,
    `**Payload Type:** ${decoded.kindLabel}`,
    `**Input Mode:** ${decoded.mode === "eip712" ? "EIP-712 Typed Data JSON" : "Raw Hex Calldata"}`,
    "",
    "## What This Actually Does",
    "",
    `> ${risk.summary}`,
    "",
    "## Domain Information",
    "",
    `- **Name:** ${decoded.domain.name ?? "Not specified"}`,
    `- **Version:** ${decoded.domain.version ?? "Not specified"}`,
    `- **Chain:** ${decoded.domain.chainName ?? "Not specified"}${decoded.domain.chainId ? ` (${decoded.domain.chainId})` : ""}`,
    `- **Verifying Contract:** ${decoded.domain.verifyingContract ?? "Not specified"}${decoded.domain.verifyingContractLabel ? ` (${decoded.domain.verifyingContractLabel})` : ""}`,
    "",
    "## Red Flags",
    "",
  ];

  if (risk.redFlags.length === 0) {
    lines.push("- No red flags triggered.");
  } else {
    for (const flag of risk.redFlags) {
      lines.push(`- **[${flag.severity.toUpperCase()}] ${flag.title}** — ${flag.explanation}`);
    }
  }

  lines.push("", "## Decoded Parameters", "", "| Field | Value |", "| --- | --- |");
  for (const param of decoded.params) {
    const safeVal = param.value.replace(/\|/g, "\\|");
    const badge = param.badge ? ` (${param.badge})` : "";
    lines.push("| " + param.label + " | `" + safeVal + "`" + badge + " |");
  }

  lines.push(
    "",
    "---",
    "*Generated locally by SignGuard — 100% read-only & offline-first. Nothing left your device.*"
  );

  return lines.join("\n");
}
