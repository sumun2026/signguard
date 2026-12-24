import {
  type DecodedSignature,
  formatUtcTimestamp,
} from "./decoder";
import { shortenAddress } from "./known-addresses";

export type RiskVerdict = "Safe" | "Caution" | "High Risk" | "Critical";
export type FlagSeverity = "info" | "medium" | "high" | "critical";

export interface RedFlag {
  id: string;
  title: string;
  severity: FlagSeverity;
  explanation: string;
  explorerUrl?: string;
}

export interface RiskAssessment {
  score: number;
  verdict: RiskVerdict;
  summary: string;
  redFlags: RedFlag[];
}

const THIRTY_DAYS_SEC = 30 * 86_400;

export function formatRelativeCountdown(targetSec: number, nowSec: number): string {
  const diff = targetSec - nowSec;
  const abs = Math.abs(diff);
  const past = diff < 0;

  let unit: string;
  let value: number;
  if (abs >= 365 * 86_400) {
    value = Math.round(abs / (365.25 * 86_400));
    unit = value === 1 ? "year" : "years";
  } else if (abs >= 30 * 86_400) {
    value = Math.round(abs / (30 * 86_400));
    unit = value === 1 ? "month" : "months";
  } else if (abs >= 86_400) {
    value = Math.round(abs / 86_400);
    unit = value === 1 ? "day" : "days";
  } else if (abs >= 3_600) {
    value = Math.round(abs / 3_600);
    unit = value === 1 ? "hour" : "hours";
  } else {
    value = Math.max(1, Math.round(abs / 60));
    unit = value === 1 ? "minute" : "minutes";
  }

  return past ? `Expired ${value} ${unit} ago` : `Expires in ${value} ${unit}`;
}

export function buildPlainEnglishSummary(decoded: DecodedSignature): string {
  const chainText = decoded.domain.chainName ? ` on ${decoded.domain.chainName}` : "";
  const spenderShort = decoded.spender ? shortenAddress(decoded.spender) : "an unknown address";
  const spenderDesc = decoded.spenderLabel
    ? `${decoded.spenderLabel} (${spenderShort})`
    : spenderShort;

  const primaryDeadline = decoded.deadlines[0];
  const untilText = primaryDeadline
    ? ` until ${formatUtcTimestamp(primaryDeadline.timestamp)}`
    : "";

  switch (decoded.kind) {
    case "ERC2612_PERMIT":
    case "ERC2612_PERMIT_CALLDATA": {
      const a = decoded.allowances[0];
      const tokenName = a?.tokenSymbol ?? decoded.domain.name ?? "your token";
      const amountPhrase = a?.isUnlimited
        ? `an UNLIMITED amount of your ${tokenName}`
        : `${a?.formattedAmount ?? "tokens"}`;
      return `Allows ${spenderDesc} to spend ${amountPhrase}${chainText}${untilText}.`;
    }

    case "PERMIT2_SINGLE":
    case "PERMIT2_PERMIT_CALLDATA": {
      const a = decoded.allowances[0];
      const tokenName = a?.tokenSymbol ?? (a?.tokenAddress ? shortenAddress(a.tokenAddress) : "your token");
      const amountPhrase = a?.isUnlimited
        ? `an UNLIMITED amount of your ${tokenName}`
        : `${a?.formattedAmount ?? "tokens"}`;
      return `Grants ${spenderDesc} Permit2 approval to spend ${amountPhrase}${chainText}${untilText}.`;
    }

    case "PERMIT2_BATCH":
    case "PERMIT2_BATCH_CALLDATA": {
      const count = decoded.allowances.length;
      const anyUnlimited = decoded.allowances.some((a) => a.isUnlimited);
      const tokenList = decoded.allowances
        .map((a) => (a.isUnlimited ? `UNLIMITED ${a.tokenSymbol ?? "token"}` : a.formattedAmount))
        .slice(0, 3)
        .join(", ");
      return `Grants ${spenderDesc} Permit2 batch approval across ${count} tokens (${tokenList}${count > 3 ? ", ..." : ""})${anyUnlimited ? " including UNLIMITED access" : ""}${chainText}${untilText}.`;
    }

    case "PERMIT2_TRANSFER_FROM": {
      const a = decoded.allowances[0];
      const tokenName = a?.tokenSymbol ?? (a?.tokenAddress ? shortenAddress(a.tokenAddress) : "your token");
      const amountPhrase = a?.isUnlimited
        ? `an UNLIMITED amount of your ${tokenName}`
        : `${a?.formattedAmount ?? "tokens"}`;
      return `Authorizes ${spenderDesc} to pull ${amountPhrase} directly from your wallet via Permit2${chainText}${untilText}.`;
    }

    case "PERMIT2_BATCH_TRANSFER_FROM": {
      const count = decoded.allowances.length;
      const tokenList = decoded.allowances
        .map((a) => a.formattedAmount)
        .slice(0, 3)
        .join(", ");
      return `Authorizes ${spenderDesc} to pull ${count} tokens (${tokenList}${count > 3 ? ", ..." : ""}) directly from your wallet via Permit2${chainText}${untilText}.`;
    }

    case "SEAPORT_ORDER": {
      const order = decoded.seaportOrder;
      const marketplace = decoded.domain.verifyingContractLabel ?? decoded.domain.name ?? "Seaport";
      if (order?.hasNftOffer && order.isZeroConsiderationForOfferer) {
        const nft = order.offer.find((o) => o.isNft);
        const nftDesc = nft ? `NFT #${nft.identifier}` : "your NFT";
        return `Lists ${nftDesc} on ${marketplace}${chainText} for 0 payment (you receive nothing in return). Anyone who fills this order can claim your NFT for free.`;
      }
      return `Creates a ${marketplace} order${chainText} offering ${order?.offer.length ?? 0} item(s) in exchange for ${order?.consideration.length ?? 0} consideration item(s)${untilText}.`;
    }

    case "ERC20_APPROVE_CALLDATA": {
      const a = decoded.allowances[0];
      const amountPhrase = a?.isUnlimited
        ? "an UNLIMITED amount of your token"
        : a?.formattedAmount ?? "tokens";
      return `Submits an on-chain ERC-20 approve() transaction allowing ${spenderDesc} to spend ${amountPhrase}${chainText}.`;
    }

    case "ERC20_INCREASE_ALLOWANCE_CALLDATA": {
      const a = decoded.allowances[0];
      const amountPhrase = a?.isUnlimited
        ? "an UNLIMITED amount"
        : a?.formattedAmount ?? "additional tokens";
      return `Increases ${spenderDesc}'s ERC-20 token allowance by ${amountPhrase}${chainText}.`;
    }

    case "SET_APPROVAL_FOR_ALL_CALLDATA": {
      const op = decoded.setApprovalForAll;
      if (op?.approved) {
        return `Grants ${spenderDesc} full operator control over EVERY NFT you hold in this collection${chainText}.`;
      }
      return `Revokes ${spenderDesc}'s operator approval for this NFT collection${chainText}.`;
    }

    case "GENERIC_EIP712": {
      const appName = decoded.domain.name ?? "an application";
      return `Signs a custom EIP-712 message (${decoded.primaryType ?? "TypedData"}) for ${appName}${chainText}. No standard token approval or NFT transfer fields were detected.`;
    }
  }
}

export function analyzeSignature(
  decoded: DecodedSignature,
  nowSec: number = Math.floor(Date.now() / 1000)
): RiskAssessment {
  const redFlags: RedFlag[] = [];
  let score = 0;

  // 1. Unlimited Approval
  const unlimitedAllowances = decoded.allowances.filter((a) => a.isUnlimited);
  if (unlimitedAllowances.length > 0) {
    score += 55;
    const tokens = unlimitedAllowances
      .map((a) => a.tokenSymbol ?? (a.tokenAddress ? shortenAddress(a.tokenAddress) : "token"))
      .join(", ");
    redFlags.push({
      id: "UNLIMITED_APPROVAL",
      title: "Unlimited Token Approval",
      severity: "critical",
      explanation: `Grants spending power >= 2^128 (effectively unlimited) for ${tokens}. If the spender is malicious or exploited, your entire balance can be drained.`,
    });
  }

  // 1b. setApprovalForAll(true)
  if (decoded.setApprovalForAll?.approved) {
    score += 55;
    redFlags.push({
      id: "UNLIMITED_NFT_OPERATOR",
      title: "Full Collection NFT Approval (setApprovalForAll)",
      severity: "critical",
      explanation:
        "Grants the operator permission to transfer every NFT you own in this collection at any time without another signature.",
    });
  }

  // 2. Zero / One-Sided Seaport NFT Trade
  if (decoded.seaportOrder?.hasNftOffer && decoded.seaportOrder.isZeroConsiderationForOfferer) {
    score += 75;
    redFlags.push({
      id: "ZERO_PRICE_NFT_ORDER",
      title: "Zero-Price / One-Sided NFT Order",
      severity: "critical",
      explanation:
        "This Seaport order gives away your NFT with zero payment (or no consideration routed back to your address). Classic NFT drainer signature.",
    });
  }

  // 3. Far-Future Expiration & Already Expired
  let addedFarFuture = false;
  let addedExpired = false;
  for (const dl of decoded.deadlines) {
    const delta = dl.timestamp - nowSec;
    if (delta < 0 && !addedExpired) {
      addedExpired = true;
      score += 15;
      redFlags.push({
        id: "ALREADY_EXPIRED",
        title: "Already Expired Deadline",
        severity: "medium",
        explanation: `${dl.label} is in the past (${formatUtcTimestamp(dl.timestamp)} — ${formatRelativeCountdown(dl.timestamp, nowSec)}). Signing an already-expired payload is unusual and will normally revert.`,
      });
    } else if (delta > THIRTY_DAYS_SEC && !addedFarFuture) {
      addedFarFuture = true;
      score += 25;
      redFlags.push({
        id: "FAR_FUTURE_EXPIRATION",
        title: "Far-Future Expiration (> 30 Days)",
        severity: "high",
        explanation: `${dl.label} is set far in the future: ${formatUtcTimestamp(dl.timestamp)} (${formatRelativeCountdown(dl.timestamp, nowSec)}). Long-lived approvals stay vulnerable even months or years later.`,
      });
    }
  }

  // 4. Missing Domain Binding (EIP-712 only)
  if (decoded.mode === "eip712" && (!decoded.hasDomainChainId || !decoded.hasDomainVerifyingContract)) {
    score += 25;
    const missing: string[] = [];
    if (!decoded.hasDomainChainId) missing.push("chainId");
    if (!decoded.hasDomainVerifyingContract) missing.push("verifyingContract");
    redFlags.push({
      id: "MISSING_DOMAIN_BINDING",
      title: "Missing Domain Binding (Replay Risk)",
      severity: "high",
      explanation: `EIP-712 domain is missing ${missing.join(" and ")}. Without both fields, this signature could potentially be replayed across different chains or contracts.`,
    });
  }

  // 5. Batch Token Exposure
  if (decoded.allowances.length > 1) {
    score += 15;
    redFlags.push({
      id: "BATCH_TOKEN_EXPOSURE",
      title: `Batch Multi-Token Exposure (${decoded.allowances.length} Tokens)`,
      severity: "medium",
      explanation: `A single signature authorizes access to ${decoded.allowances.length} separate tokens at once. Verify every token and amount carefully before signing.`,
    });
  }

  // 6. Unknown Spender Warning (or Known Contract Note)
  if (decoded.spender && !(decoded.setApprovalForAll && !decoded.setApprovalForAll.approved)) {
    if (!decoded.spenderLabel) {
      score += decoded.allowances.length > 1 ? 20 : 15;
      redFlags.push({
        id: "UNKNOWN_SPENDER",
        title: "Unknown Spender Address",
        severity: "medium",
        explanation: `Spender ${shortenAddress(decoded.spender)} is not a recognized canonical protocol contract in SignGuard's local address book. Verify this contract on the block explorer before signing.`,
        explorerUrl: decoded.spenderExplorerUrl,
      });
    } else {
      redFlags.push({
        id: "KNOWN_PROTOCOL_SPENDER",
        title: `Recognized Contract: ${decoded.spenderLabel}`,
        severity: "info",
        explanation: `Spender matches the canonical ${decoded.spenderLabel} address (${shortenAddress(decoded.spender)}). Still verify the exact amount and expiration.`,
        explorerUrl: decoded.spenderExplorerUrl,
      });
    }
  }

  const clampedScore = Math.min(100, Math.max(0, score));
  const verdict: RiskVerdict =
    clampedScore >= 75
      ? "Critical"
      : clampedScore >= 50
        ? "High Risk"
        : clampedScore >= 20
          ? "Caution"
          : "Safe";

  return {
    score: clampedScore,
    verdict,
    summary: buildPlainEnglishSummary(decoded),
    redFlags,
  };
}
