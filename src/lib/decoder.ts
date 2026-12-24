import { decodeFunctionData, formatUnits, isAddress, parseAbi } from "viem";
import {
  getChainInfo,
  getExplorerAddressUrl,
  lookupProtocolContract,
  lookupToken,
  shortenAddress,
} from "./known-addresses";

export type InputMode = "eip712" | "calldata";

export type SignatureKind =
  | "ERC2612_PERMIT"
  | "PERMIT2_SINGLE"
  | "PERMIT2_BATCH"
  | "PERMIT2_TRANSFER_FROM"
  | "PERMIT2_BATCH_TRANSFER_FROM"
  | "SEAPORT_ORDER"
  | "ERC20_APPROVE_CALLDATA"
  | "ERC20_INCREASE_ALLOWANCE_CALLDATA"
  | "ERC2612_PERMIT_CALLDATA"
  | "PERMIT2_PERMIT_CALLDATA"
  | "PERMIT2_BATCH_CALLDATA"
  | "SET_APPROVAL_FOR_ALL_CALLDATA"
  | "GENERIC_EIP712";

export interface DecodedDomain {
  name?: string;
  version?: string;
  chainId?: number;
  chainName?: string;
  verifyingContract?: string;
  verifyingContractLabel?: string;
  verifyingContractExplorerUrl?: string;
  salt?: string;
}

export interface DecodedAllowance {
  tokenAddress?: string;
  tokenSymbol?: string;
  tokenDecimals?: number;
  rawAmount: string;
  formattedAmount: string;
  isUnlimited: boolean;
  expiration?: number;
  nonce?: string;
}

export interface DecodedSeaportItem {
  itemType: number;
  itemTypeLabel: string;
  token: string;
  tokenSymbol?: string;
  identifier: string;
  startAmount: string;
  endAmount: string;
  formattedAmount?: string;
  recipient?: string;
  isNft: boolean;
}

export interface DecodedSeaportOrder {
  offerer?: string;
  zone?: string;
  startTime?: number;
  endTime?: number;
  offer: DecodedSeaportItem[];
  consideration: DecodedSeaportItem[];
  hasNftOffer: boolean;
  isZeroConsiderationForOfferer: boolean;
}

export interface DecodedParam {
  label: string;
  value: string;
  rawValue?: string;
  isAddress?: boolean;
  explorerUrl?: string;
  badge?: string;
}

export interface DecodedSignature {
  mode: InputMode;
  kind: SignatureKind;
  kindLabel: string;
  primaryType?: string;
  functionName?: string;
  domain: DecodedDomain;
  owner?: string;
  spender?: string;
  spenderLabel?: string;
  spenderExplorerUrl?: string;
  allowances: DecodedAllowance[];
  deadlines: { label: string; timestamp: number }[];
  seaportOrder?: DecodedSeaportOrder;
  setApprovalForAll?: { operator: string; approved: boolean };
  params: DecodedParam[];
  hasDomainChainId: boolean;
  hasDomainVerifyingContract: boolean;
}

export type DecodeResult =
  | { ok: true; data: DecodedSignature }
  | { ok: false; error: string };

export const UNLIMITED_THRESHOLD = 1n << 128n;

const CALLDATA_ABI = parseAbi([
  "function approve(address spender, uint256 amount)",
  "function increaseAllowance(address spender, uint256 addedValue)",
  "function permit(address owner, address spender, uint256 value, uint256 deadline, uint8 v, bytes32 r, bytes32 s)",
  "function setApprovalForAll(address operator, bool approved)",
  "function permit(address owner, ((address token, uint160 amount, uint48 expiration, uint48 nonce) details, address spender, uint256 sigDeadline) permitSingle, bytes signature)",
  "function permit(address owner, ((address token, uint160 amount, uint48 expiration, uint48 nonce)[] details, address spender, uint256 sigDeadline) permitBatch, bytes signature)",
]);

const SEAPORT_ITEM_TYPES: Record<number, string> = {
  0: "Native Token",
  1: "ERC-20",
  2: "ERC-721 NFT",
  3: "ERC-1155 NFT",
  4: "ERC-721 (Criteria)",
  5: "ERC-1155 (Criteria)",
};

export function parseBigIntSafe(value: unknown): bigint | null {
  if (typeof value === "bigint") return value;
  if (typeof value === "number" && Number.isFinite(value) && Number.isInteger(value)) {
    return BigInt(value);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^0x[0-9a-fA-F]+$/.test(trimmed) || /^-?\d+$/.test(trimmed)) {
      try {
        return BigInt(trimmed);
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function parseTimestampSafe(value: unknown): number | null {
  const big = parseBigIntSafe(value);
  if (big === null || big < 0n) return null;
  if (big > 8_640_000_000_000n) {
    // Cap absurdly large timestamps (e.g., maxUint256) safely while keeping them far-future
    return 253_402_300_799; // 9999-12-31T23:59:59Z
  }
  const num = Number(big);
  return Number.isSafeInteger(num) ? num : null;
}

export function formatAmountWithToken(
  raw: bigint,
  chainId: number | undefined,
  tokenAddress?: string
): { formatted: string; isUnlimited: boolean; symbol?: string; decimals?: number } {
  const token = lookupToken(chainId, tokenAddress);
  const isUnlimited = raw >= UNLIMITED_THRESHOLD;
  if (isUnlimited) {
    return {
      formatted: token ? `UNLIMITED ${token.symbol}` : "UNLIMITED",
      isUnlimited: true,
      symbol: token?.symbol,
      decimals: token?.decimals,
    };
  }
  if (token) {
    const human = formatUnits(raw, token.decimals);
    const cleaned = formatDecimalString(human);
    return {
      formatted: `${cleaned} ${token.symbol}`,
      isUnlimited: false,
      symbol: token.symbol,
      decimals: token.decimals,
    };
  }
  return {
    formatted: `${raw.toString()} (raw units)`,
    isUnlimited: false,
  };
}

function formatDecimalString(numStr: string): string {
  const [intPart, decPart] = numStr.split(".");
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (!decPart) return formattedInt;
  const trimmedDec = decPart.slice(0, 6).replace(/0+$/, "");
  return trimmedDec ? `${formattedInt}.${trimmedDec}` : formattedInt;
}

export function safeStringify(value: unknown): string {
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value === null || value === undefined) return "—";
  try {
    return JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
  } catch {
    return String(value);
  }
}

export function formatUtcTimestamp(unixSeconds: number): string {
  try {
    const d = new Date(unixSeconds * 1000);
    if (Number.isNaN(d.getTime())) return `Unix ${unixSeconds}`;
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }) + " UTC";
  } catch {
    return `Unix ${unixSeconds}`;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractDomain(rawDomain: unknown): {
  domain: DecodedDomain;
  hasChainId: boolean;
  hasVerifyingContract: boolean;
} {
  if (!isRecord(rawDomain)) {
    return { domain: {}, hasChainId: false, hasVerifyingContract: false };
  }

  let chainId: number | undefined;
  if (rawDomain.chainId !== undefined && rawDomain.chainId !== null && rawDomain.chainId !== "") {
    const parsedChain = parseBigIntSafe(rawDomain.chainId);
    if (parsedChain !== null && parsedChain > 0n && parsedChain <= BigInt(Number.MAX_SAFE_INTEGER)) {
      chainId = Number(parsedChain);
    }
  }

  const chainInfo = getChainInfo(chainId);
  const verifyingContract =
    typeof rawDomain.verifyingContract === "string" && isAddress(rawDomain.verifyingContract)
      ? rawDomain.verifyingContract
      : undefined;

  const knownProtocol = lookupProtocolContract(verifyingContract);
  const knownToken = lookupToken(chainId, verifyingContract);

  const verifyingContractLabel = knownProtocol
    ? `${knownProtocol.name} (Official)`
    : knownToken
      ? `${knownToken.name} (${knownToken.symbol})`
      : undefined;

  const domain: DecodedDomain = {
    name: typeof rawDomain.name === "string" ? rawDomain.name : undefined,
    version: typeof rawDomain.version === "string" ? rawDomain.version : undefined,
    chainId,
    chainName: chainInfo?.name ?? (chainId ? `Chain #${chainId}` : undefined),
    verifyingContract,
    verifyingContractLabel,
    verifyingContractExplorerUrl: verifyingContract
      ? getExplorerAddressUrl(chainId, verifyingContract)
      : undefined,
    salt: typeof rawDomain.salt === "string" ? rawDomain.salt : undefined,
  };

  return {
    domain,
    hasChainId: chainId !== undefined,
    hasVerifyingContract: verifyingContract !== undefined,
  };
}

function buildAddressParam(
  label: string,
  address: string,
  chainId: number | undefined
): DecodedParam {
  const protocol = lookupProtocolContract(address);
  const token = lookupToken(chainId, address);
  const badge = protocol
    ? `${protocol.name} (Official)`
    : token
      ? `${token.symbol} Token`
      : undefined;
  return {
    label,
    value: address,
    isAddress: true,
    explorerUrl: getExplorerAddressUrl(chainId, address),
    badge,
  };
}

function enrichSpender(
  spender: string | undefined,
  chainId: number | undefined
): { spender?: string; spenderLabel?: string; spenderExplorerUrl?: string } {
  if (!spender || !isAddress(spender)) return {};
  const protocol = lookupProtocolContract(spender);
  return {
    spender,
    spenderLabel: protocol ? `${protocol.name} (Official)` : undefined,
    spenderExplorerUrl: getExplorerAddressUrl(chainId, spender),
  };
}

function parseSeaportItem(
  raw: unknown,
  chainId: number | undefined
): DecodedSeaportItem | null {
  if (!isRecord(raw)) return null;
  const itemTypeBig = parseBigIntSafe(raw.itemType);
  const itemType = itemTypeBig !== null ? Number(itemTypeBig) : -1;
  const token = typeof raw.token === "string" ? raw.token : "0x0000000000000000000000000000000000000000";
  const identifier = safeStringify(raw.identifierOrCriteria ?? raw.identifier ?? "0");
  const startAmountBig = parseBigIntSafe(raw.startAmount) ?? 0n;
  const endAmountBig = parseBigIntSafe(raw.endAmount) ?? startAmountBig;
  const recipient = typeof raw.recipient === "string" ? raw.recipient : undefined;
  const isNft = itemType === 2 || itemType === 3 || itemType === 4 || itemType === 5;

  let formattedAmount: string | undefined;
  let tokenSymbol: string | undefined;
  if (itemType === 0) {
    const chain = getChainInfo(chainId);
    tokenSymbol = chain?.nativeSymbol ?? "ETH";
    formattedAmount = `${formatDecimalString(formatUnits(startAmountBig, 18))} ${tokenSymbol}`;
  } else if (itemType === 1) {
    const fmt = formatAmountWithToken(startAmountBig, chainId, token);
    formattedAmount = fmt.formatted;
    tokenSymbol = fmt.symbol;
  } else if (isNft) {
    formattedAmount = `${startAmountBig.toString()} NFT (ID #${identifier})`;
  }

  return {
    itemType,
    itemTypeLabel: SEAPORT_ITEM_TYPES[itemType] ?? `Type ${itemType}`,
    token,
    tokenSymbol,
    identifier,
    startAmount: startAmountBig.toString(),
    endAmount: endAmountBig.toString(),
    formattedAmount,
    recipient,
    isNft,
  };
}

export function decodeEip712Json(rawJson: string): DecodeResult {
  const trimmed = rawJson.trim();
  if (!trimmed) {
    return { ok: false, error: "Paste an EIP-712 typed-data JSON payload to inspect." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Invalid JSON syntax";
    return { ok: false, error: `Malformed JSON: ${msg}` };
  }

  if (!isRecord(parsed)) {
    return {
      ok: false,
      error: "EIP-712 payload must be a JSON object containing domain, types, primaryType, and message.",
    };
  }

  const primaryType = typeof parsed.primaryType === "string" ? parsed.primaryType : undefined;
  const message = isRecord(parsed.message) ? parsed.message : null;
  if (!message) {
    return {
      ok: false,
      error: 'Missing or invalid "message" object in EIP-712 payload.',
    };
  }

  const { domain, hasChainId, hasVerifyingContract } = extractDomain(parsed.domain);
  const chainId = domain.chainId;

  // 1. ERC-2612 Permit
  if (
    primaryType === "Permit" ||
    (!primaryType &&
      typeof message.owner === "string" &&
      typeof message.spender === "string" &&
      message.value !== undefined &&
      message.deadline !== undefined)
  ) {
    const owner = typeof message.owner === "string" ? message.owner : undefined;
    const spenderRaw = typeof message.spender === "string" ? message.spender : undefined;
    const valueBig = parseBigIntSafe(message.value) ?? 0n;
    const deadlineTs = parseTimestampSafe(message.deadline);
    const nonce = message.nonce !== undefined ? safeStringify(message.nonce) : undefined;
    const amountFmt = formatAmountWithToken(valueBig, chainId, domain.verifyingContract);

    const allowances: DecodedAllowance[] = [
      {
        tokenAddress: domain.verifyingContract,
        tokenSymbol: amountFmt.symbol ?? domain.name,
        tokenDecimals: amountFmt.decimals,
        rawAmount: valueBig.toString(),
        formattedAmount: amountFmt.formatted,
        isUnlimited: amountFmt.isUnlimited,
        expiration: deadlineTs ?? undefined,
        nonce,
      },
    ];

    const deadlines: { label: string; timestamp: number }[] = [];
    if (deadlineTs !== null) {
      deadlines.push({ label: "Permit Deadline", timestamp: deadlineTs });
    }

    const params: DecodedParam[] = [];
    if (owner && isAddress(owner)) params.push(buildAddressParam("Owner (You)", owner, chainId));
    if (spenderRaw && isAddress(spenderRaw)) params.push(buildAddressParam("Spender", spenderRaw, chainId));
    params.push({
      label: "Allowance Value",
      value: amountFmt.formatted,
      rawValue: valueBig.toString(),
      badge: amountFmt.isUnlimited ? "UNLIMITED" : undefined,
    });
    if (nonce !== undefined) params.push({ label: "Nonce", value: nonce });
    if (deadlineTs !== null) {
      params.push({
        label: "Deadline",
        value: formatUtcTimestamp(deadlineTs),
        rawValue: String(deadlineTs),
      });
    }

    return {
      ok: true,
      data: {
        mode: "eip712",
        kind: "ERC2612_PERMIT",
        kindLabel: "ERC-2612 Gasless Token Permit",
        primaryType: primaryType ?? "Permit",
        domain,
        owner,
        ...enrichSpender(spenderRaw, chainId),
        allowances,
        deadlines,
        params,
        hasDomainChainId: hasChainId,
        hasDomainVerifyingContract: hasVerifyingContract,
      },
    };
  }

  // 2. Permit2 PermitSingle
  if (primaryType === "PermitSingle" && isRecord(message.details)) {
    const details = message.details;
    const tokenAddr = typeof details.token === "string" ? details.token : undefined;
    const amountBig = parseBigIntSafe(details.amount) ?? 0n;
    const expirationTs = parseTimestampSafe(details.expiration);
    const sigDeadlineTs = parseTimestampSafe(message.sigDeadline);
    const nonce = details.nonce !== undefined ? safeStringify(details.nonce) : undefined;
    const spenderRaw = typeof message.spender === "string" ? message.spender : undefined;
    const amountFmt = formatAmountWithToken(amountBig, chainId, tokenAddr);

    const allowances: DecodedAllowance[] = [
      {
        tokenAddress: tokenAddr,
        tokenSymbol: amountFmt.symbol,
        tokenDecimals: amountFmt.decimals,
        rawAmount: amountBig.toString(),
        formattedAmount: amountFmt.formatted,
        isUnlimited: amountFmt.isUnlimited,
        expiration: expirationTs ?? undefined,
        nonce,
      },
    ];

    const deadlines: { label: string; timestamp: number }[] = [];
    if (expirationTs !== null) deadlines.push({ label: "Allowance Expiration", timestamp: expirationTs });
    if (sigDeadlineTs !== null) deadlines.push({ label: "Signature Deadline", timestamp: sigDeadlineTs });

    const params: DecodedParam[] = [];
    if (spenderRaw && isAddress(spenderRaw)) params.push(buildAddressParam("Spender", spenderRaw, chainId));
    if (tokenAddr && isAddress(tokenAddr)) params.push(buildAddressParam("Token", tokenAddr, chainId));
    params.push({
      label: "Allowance Amount",
      value: amountFmt.formatted,
      rawValue: amountBig.toString(),
      badge: amountFmt.isUnlimited ? "UNLIMITED" : undefined,
    });
    if (expirationTs !== null) {
      params.push({
        label: "Allowance Expiration",
        value: formatUtcTimestamp(expirationTs),
        rawValue: String(expirationTs),
      });
    }
    if (sigDeadlineTs !== null) {
      params.push({
        label: "Signature Deadline",
        value: formatUtcTimestamp(sigDeadlineTs),
        rawValue: String(sigDeadlineTs),
      });
    }
    if (nonce !== undefined) params.push({ label: "Nonce", value: nonce });

    return {
      ok: true,
      data: {
        mode: "eip712",
        kind: "PERMIT2_SINGLE",
        kindLabel: "Permit2 Single Token Approval",
        primaryType,
        domain,
        ...enrichSpender(spenderRaw, chainId),
        allowances,
        deadlines,
        params,
        hasDomainChainId: hasChainId,
        hasDomainVerifyingContract: hasVerifyingContract,
      },
    };
  }

  // 3. Permit2 PermitBatch
  if (primaryType === "PermitBatch" && Array.isArray(message.details)) {
    const spenderRaw = typeof message.spender === "string" ? message.spender : undefined;
    const sigDeadlineTs = parseTimestampSafe(message.sigDeadline);
    const allowances: DecodedAllowance[] = [];
    const deadlines: { label: string; timestamp: number }[] = [];
    const params: DecodedParam[] = [];

    if (spenderRaw && isAddress(spenderRaw)) {
      params.push(buildAddressParam("Spender", spenderRaw, chainId));
    }

    message.details.forEach((entry, idx) => {
      if (!isRecord(entry)) return;
      const tokenAddr = typeof entry.token === "string" ? entry.token : undefined;
      const amountBig = parseBigIntSafe(entry.amount) ?? 0n;
      const expirationTs = parseTimestampSafe(entry.expiration);
      const nonce = entry.nonce !== undefined ? safeStringify(entry.nonce) : undefined;
      const amountFmt = formatAmountWithToken(amountBig, chainId, tokenAddr);

      allowances.push({
        tokenAddress: tokenAddr,
        tokenSymbol: amountFmt.symbol,
        tokenDecimals: amountFmt.decimals,
        rawAmount: amountBig.toString(),
        formattedAmount: amountFmt.formatted,
        isUnlimited: amountFmt.isUnlimited,
        expiration: expirationTs ?? undefined,
        nonce,
      });

      if (tokenAddr && isAddress(tokenAddr)) {
        params.push(buildAddressParam(`Token #${idx + 1}`, tokenAddr, chainId));
      }
      params.push({
        label: `Amount #${idx + 1}`,
        value: amountFmt.formatted,
        rawValue: amountBig.toString(),
        badge: amountFmt.isUnlimited ? "UNLIMITED" : undefined,
      });
      if (expirationTs !== null) {
        deadlines.push({ label: `Token #${idx + 1} Expiration`, timestamp: expirationTs });
        params.push({
          label: `Expiration #${idx + 1}`,
          value: formatUtcTimestamp(expirationTs),
          rawValue: String(expirationTs),
        });
      }
    });

    if (sigDeadlineTs !== null) {
      deadlines.push({ label: "Signature Deadline", timestamp: sigDeadlineTs });
      params.push({
        label: "Signature Deadline",
        value: formatUtcTimestamp(sigDeadlineTs),
        rawValue: String(sigDeadlineTs),
      });
    }

    return {
      ok: true,
      data: {
        mode: "eip712",
        kind: "PERMIT2_BATCH",
        kindLabel: `Permit2 Batch Approval (${allowances.length} Tokens)`,
        primaryType,
        domain,
        ...enrichSpender(spenderRaw, chainId),
        allowances,
        deadlines,
        params,
        hasDomainChainId: hasChainId,
        hasDomainVerifyingContract: hasVerifyingContract,
      },
    };
  }

  // 4. Permit2 PermitTransferFrom
  if (primaryType === "PermitTransferFrom" && isRecord(message.permitted)) {
    const permitted = message.permitted;
    const tokenAddr = typeof permitted.token === "string" ? permitted.token : undefined;
    const amountBig = parseBigIntSafe(permitted.amount) ?? 0n;
    const spenderRaw = typeof message.spender === "string" ? message.spender : undefined;
    const deadlineTs = parseTimestampSafe(message.deadline);
    const nonce = message.nonce !== undefined ? safeStringify(message.nonce) : undefined;
    const amountFmt = formatAmountWithToken(amountBig, chainId, tokenAddr);

    const allowances: DecodedAllowance[] = [
      {
        tokenAddress: tokenAddr,
        tokenSymbol: amountFmt.symbol,
        tokenDecimals: amountFmt.decimals,
        rawAmount: amountBig.toString(),
        formattedAmount: amountFmt.formatted,
        isUnlimited: amountFmt.isUnlimited,
        expiration: deadlineTs ?? undefined,
        nonce,
      },
    ];

    const deadlines: { label: string; timestamp: number }[] = [];
    if (deadlineTs !== null) deadlines.push({ label: "Transfer Deadline", timestamp: deadlineTs });

    const params: DecodedParam[] = [];
    if (spenderRaw && isAddress(spenderRaw)) params.push(buildAddressParam("Spender", spenderRaw, chainId));
    if (tokenAddr && isAddress(tokenAddr)) params.push(buildAddressParam("Token", tokenAddr, chainId));
    params.push({
      label: "Transfer Amount",
      value: amountFmt.formatted,
      rawValue: amountBig.toString(),
      badge: amountFmt.isUnlimited ? "UNLIMITED" : undefined,
    });
    if (nonce !== undefined) params.push({ label: "Nonce", value: nonce });
    if (deadlineTs !== null) {
      params.push({
        label: "Deadline",
        value: formatUtcTimestamp(deadlineTs),
        rawValue: String(deadlineTs),
      });
    }

    return {
      ok: true,
      data: {
        mode: "eip712",
        kind: "PERMIT2_TRANSFER_FROM",
        kindLabel: "Permit2 Single-Shot Transfer",
        primaryType,
        domain,
        ...enrichSpender(spenderRaw, chainId),
        allowances,
        deadlines,
        params,
        hasDomainChainId: hasChainId,
        hasDomainVerifyingContract: hasVerifyingContract,
      },
    };
  }

  // 5. Permit2 PermitBatchTransferFrom
  if (primaryType === "PermitBatchTransferFrom" && Array.isArray(message.permitted)) {
    const spenderRaw = typeof message.spender === "string" ? message.spender : undefined;
    const deadlineTs = parseTimestampSafe(message.deadline);
    const nonce = message.nonce !== undefined ? safeStringify(message.nonce) : undefined;
    const allowances: DecodedAllowance[] = [];
    const deadlines: { label: string; timestamp: number }[] = [];
    const params: DecodedParam[] = [];

    if (spenderRaw && isAddress(spenderRaw)) {
      params.push(buildAddressParam("Spender", spenderRaw, chainId));
    }

    message.permitted.forEach((entry, idx) => {
      if (!isRecord(entry)) return;
      const tokenAddr = typeof entry.token === "string" ? entry.token : undefined;
      const amountBig = parseBigIntSafe(entry.amount) ?? 0n;
      const amountFmt = formatAmountWithToken(amountBig, chainId, tokenAddr);

      allowances.push({
        tokenAddress: tokenAddr,
        tokenSymbol: amountFmt.symbol,
        tokenDecimals: amountFmt.decimals,
        rawAmount: amountBig.toString(),
        formattedAmount: amountFmt.formatted,
        isUnlimited: amountFmt.isUnlimited,
        expiration: deadlineTs ?? undefined,
        nonce,
      });

      if (tokenAddr && isAddress(tokenAddr)) {
        params.push(buildAddressParam(`Token #${idx + 1}`, tokenAddr, chainId));
      }
      params.push({
        label: `Transfer Amount #${idx + 1}`,
        value: amountFmt.formatted,
        rawValue: amountBig.toString(),
        badge: amountFmt.isUnlimited ? "UNLIMITED" : undefined,
      });
    });

    if (nonce !== undefined) params.push({ label: "Nonce", value: nonce });
    if (deadlineTs !== null) {
      deadlines.push({ label: "Transfer Deadline", timestamp: deadlineTs });
      params.push({
        label: "Deadline",
        value: formatUtcTimestamp(deadlineTs),
        rawValue: String(deadlineTs),
      });
    }

    return {
      ok: true,
      data: {
        mode: "eip712",
        kind: "PERMIT2_BATCH_TRANSFER_FROM",
        kindLabel: `Permit2 Batch Transfer (${allowances.length} Tokens)`,
        primaryType,
        domain,
        ...enrichSpender(spenderRaw, chainId),
        allowances,
        deadlines,
        params,
        hasDomainChainId: hasChainId,
        hasDomainVerifyingContract: hasVerifyingContract,
      },
    };
  }

  // 6. Seaport OrderComponents
  if (
    primaryType === "OrderComponents" ||
    (Array.isArray(message.offer) && Array.isArray(message.consideration))
  ) {
    const offerer = typeof message.offerer === "string" ? message.offerer : undefined;
    const zone = typeof message.zone === "string" ? message.zone : undefined;
    const startTime = parseTimestampSafe(message.startTime) ?? undefined;
    const endTime = parseTimestampSafe(message.endTime) ?? undefined;

    const offer = Array.isArray(message.offer)
      ? message.offer
          .map((item) => parseSeaportItem(item, chainId))
          .filter((i): i is DecodedSeaportItem => i !== null)
      : [];

    const consideration = Array.isArray(message.consideration)
      ? message.consideration
          .map((item) => parseSeaportItem(item, chainId))
          .filter((i): i is DecodedSeaportItem => i !== null)
      : [];

    const hasNftOffer = offer.some((item) => item.isNft);

    const paymentToOfferer = consideration.filter((item) => {
      const start = parseBigIntSafe(item.startAmount) ?? 0n;
      const end = parseBigIntSafe(item.endAmount) ?? 0n;
      const hasPositiveValue = start > 0n || end > 0n;
      if (!hasPositiveValue) return false;
      if (!offerer || !item.recipient) return true;
      return item.recipient.toLowerCase() === offerer.toLowerCase();
    });

    const isZeroConsiderationForOfferer =
      offer.length > 0 && (consideration.length === 0 || paymentToOfferer.length === 0);

    const deadlines: { label: string; timestamp: number }[] = [];
    if (endTime !== undefined) {
      deadlines.push({ label: "Order Expiration", timestamp: endTime });
    }

    const params: DecodedParam[] = [];
    if (offerer && isAddress(offerer)) params.push(buildAddressParam("Offerer (You)", offerer, chainId));
    offer.forEach((item, idx) => {
      params.push({
        label: `You Give (Offer #${idx + 1})`,
        value: `${item.formattedAmount ?? item.startAmount} — ${shortenAddress(item.token)}`,
        rawValue: item.token,
        isAddress: isAddress(item.token),
        explorerUrl: isAddress(item.token) ? getExplorerAddressUrl(chainId, item.token) : undefined,
        badge: item.itemTypeLabel,
      });
    });

    if (consideration.length === 0) {
      params.push({
        label: "You Receive (Consideration)",
        value: "NONE (0 items — you receive nothing)",
        badge: "ZERO PAYMENT",
      });
    } else {
      consideration.forEach((item, idx) => {
        params.push({
          label: `You Receive (Consideration #${idx + 1})`,
          value: `${item.formattedAmount ?? item.startAmount}${item.recipient ? ` → ${shortenAddress(item.recipient)}` : ""}`,
          rawValue: item.token,
          badge: item.itemTypeLabel,
        });
      });
    }

    if (endTime !== undefined) {
      params.push({
        label: "Order End Time",
        value: formatUtcTimestamp(endTime),
        rawValue: String(endTime),
      });
    }

    return {
      ok: true,
      data: {
        mode: "eip712",
        kind: "SEAPORT_ORDER",
        kindLabel: "Seaport Marketplace Order",
        primaryType: primaryType ?? "OrderComponents",
        domain,
        owner: offerer,
        allowances: [],
        deadlines,
        seaportOrder: {
          offerer,
          zone,
          startTime,
          endTime,
          offer,
          consideration,
          hasNftOffer,
          isZeroConsiderationForOfferer,
        },
        params,
        hasDomainChainId: hasChainId,
        hasDomainVerifyingContract: hasVerifyingContract,
      },
    };
  }

  // 7. Generic EIP-712 fallback
  const params: DecodedParam[] = [];
  const deadlines: { label: string; timestamp: number }[] = [];
  let spenderRaw: string | undefined;

  for (const [key, val] of Object.entries(message)) {
    if (typeof val === "string" && isAddress(val)) {
      params.push(buildAddressParam(key, val, chainId));
      if (key.toLowerCase() === "spender" || key.toLowerCase() === "operator") {
        spenderRaw = val;
      }
      continue;
    }

    const lowerKey = key.toLowerCase();
    if (
      lowerKey.includes("deadline") ||
      lowerKey.includes("expir") ||
      lowerKey === "validuntil"
    ) {
      const ts = parseTimestampSafe(val);
      if (ts !== null && ts > 1_000_000_000) {
        deadlines.push({ label: key, timestamp: ts });
        params.push({
          label: key,
          value: formatUtcTimestamp(ts),
          rawValue: String(ts),
        });
        continue;
      }
    }

    params.push({
      label: key,
      value: safeStringify(val),
    });
  }

  return {
    ok: true,
    data: {
      mode: "eip712",
      kind: "GENERIC_EIP712",
      kindLabel: primaryType ? `EIP-712 Typed Data (${primaryType})` : "Generic EIP-712 Typed Data",
      primaryType,
      domain,
      ...enrichSpender(spenderRaw, chainId),
      allowances: [],
      deadlines,
      params,
      hasDomainChainId: hasChainId,
      hasDomainVerifyingContract: hasVerifyingContract,
    },
  };
}

export function decodeRawCalldata(rawHex: string, chainIdHint?: number): DecodeResult {
  const cleaned = rawHex.trim().replace(/\s+/g, "");
  if (!cleaned) {
    return { ok: false, error: "Paste raw transaction calldata (0x...) to decode." };
  }
  if (!/^0x[0-9a-fA-F]+$/.test(cleaned)) {
    return {
      ok: false,
      error: "Invalid hex string: calldata must start with 0x and contain only hexadecimal characters.",
    };
  }
  if (cleaned.length < 10) {
    return {
      ok: false,
      error: "Calldata is too short: must include at least a 4-byte function selector (10 hex chars).",
    };
  }
  if (cleaned.length % 2 !== 0) {
    return {
      ok: false,
      error: "Invalid hex string: calldata must have an even number of hex characters.",
    };
  }

  let decoded: ReturnType<typeof decodeFunctionData<typeof CALLDATA_ABI>>;
  try {
    decoded = decodeFunctionData({
      abi: CALLDATA_ABI,
      data: cleaned as `0x${string}`,
    });
  } catch {
    const selector = cleaned.slice(0, 10);
    return {
      ok: false,
      error: `Unrecognized or malformed calldata for selector ${selector}. Supported functions: ERC-20 approve, increaseAllowance, ERC-2612 permit, Permit2 permit/permitBatch, and setApprovalForAll.`,
    };
  }

  const chainInfo = getChainInfo(chainIdHint);
  const domain: DecodedDomain = {
    chainId: chainIdHint,
    chainName: chainInfo?.name ?? (chainIdHint ? `Chain #${chainIdHint}` : undefined),
  };

  if (decoded.functionName === "approve" || decoded.functionName === "increaseAllowance") {
    const [spender, amount] = decoded.args;
    const amountFmt = formatAmountWithToken(amount, chainIdHint);
    const isIncrease = decoded.functionName === "increaseAllowance";
    const allowances: DecodedAllowance[] = [
      {
        rawAmount: amount.toString(),
        formattedAmount: amountFmt.formatted,
        isUnlimited: amountFmt.isUnlimited,
      },
    ];

    const params: DecodedParam[] = [
      { label: "Function", value: `${decoded.functionName}(address, uint256)` },
      buildAddressParam("Spender", spender, chainIdHint),
      {
        label: isIncrease ? "Added Allowance" : "Allowance Amount",
        value: amountFmt.formatted,
        rawValue: amount.toString(),
        badge: amountFmt.isUnlimited ? "UNLIMITED" : undefined,
      },
    ];

    return {
      ok: true,
      data: {
        mode: "calldata",
        kind: isIncrease ? "ERC20_INCREASE_ALLOWANCE_CALLDATA" : "ERC20_APPROVE_CALLDATA",
        kindLabel: isIncrease ? "ERC-20 Increase Allowance Calldata" : "ERC-20 Approve Calldata",
        functionName: decoded.functionName,
        domain,
        ...enrichSpender(spender, chainIdHint),
        allowances,
        deadlines: [],
        params,
        hasDomainChainId: true,
        hasDomainVerifyingContract: true,
      },
    };
  }

  if (decoded.functionName === "setApprovalForAll") {
    const [operator, approved] = decoded.args;
    const params: DecodedParam[] = [
      { label: "Function", value: "setApprovalForAll(address, bool)" },
      buildAddressParam("Operator", operator, chainIdHint),
      {
        label: "Approved",
        value: approved ? "TRUE (Full collection control)" : "FALSE (Revoking approval)",
        badge: approved ? "UNLIMITED NFT ACCESS" : "REVOKE",
      },
    ];

    return {
      ok: true,
      data: {
        mode: "calldata",
        kind: "SET_APPROVAL_FOR_ALL_CALLDATA",
        kindLabel: "ERC-721 / ERC-1155 setApprovalForAll Calldata",
        functionName: decoded.functionName,
        domain,
        ...enrichSpender(operator, chainIdHint),
        allowances: [],
        deadlines: [],
        setApprovalForAll: { operator, approved },
        params,
        hasDomainChainId: true,
        hasDomainVerifyingContract: true,
      },
    };
  }

  if (decoded.functionName === "permit" && decoded.args.length === 7) {
    const [owner, spender, value, deadline] = decoded.args;
    const deadlineTs = parseTimestampSafe(deadline);
    const amountFmt = formatAmountWithToken(value, chainIdHint);

    const allowances: DecodedAllowance[] = [
      {
        rawAmount: value.toString(),
        formattedAmount: amountFmt.formatted,
        isUnlimited: amountFmt.isUnlimited,
        expiration: deadlineTs ?? undefined,
      },
    ];
    const deadlines =
      deadlineTs !== null ? [{ label: "Permit Deadline", timestamp: deadlineTs }] : [];

    const params: DecodedParam[] = [
      { label: "Function", value: "permit(address, address, uint256, uint256, uint8, bytes32, bytes32)" },
      buildAddressParam("Owner", owner, chainIdHint),
      buildAddressParam("Spender", spender, chainIdHint),
      {
        label: "Allowance Value",
        value: amountFmt.formatted,
        rawValue: value.toString(),
        badge: amountFmt.isUnlimited ? "UNLIMITED" : undefined,
      },
    ];
    if (deadlineTs !== null) {
      params.push({
        label: "Deadline",
        value: formatUtcTimestamp(deadlineTs),
        rawValue: String(deadlineTs),
      });
    }

    return {
      ok: true,
      data: {
        mode: "calldata",
        kind: "ERC2612_PERMIT_CALLDATA",
        kindLabel: "ERC-2612 Permit Calldata",
        functionName: "permit",
        domain,
        owner,
        ...enrichSpender(spender, chainIdHint),
        allowances,
        deadlines,
        params,
        hasDomainChainId: true,
        hasDomainVerifyingContract: true,
      },
    };
  }

  if (decoded.functionName === "permit" && decoded.args.length === 3) {
    const [owner, permitObj] = decoded.args;
    const spender = permitObj.spender;
    const sigDeadlineTs = parseTimestampSafe(permitObj.sigDeadline);
    interface Permit2DetailTuple {
      token: `0x${string}`;
      amount: bigint;
      expiration: number;
      nonce: number;
    }
    const isBatch = Array.isArray(permitObj.details);
    const detailsList: readonly Permit2DetailTuple[] = Array.isArray(permitObj.details)
      ? (permitObj.details as readonly Permit2DetailTuple[])
      : [permitObj.details as Permit2DetailTuple];

    const allowances: DecodedAllowance[] = [];
    const deadlines: { label: string; timestamp: number }[] = [];
    const params: DecodedParam[] = [
      {
        label: "Function",
        value: isBatch ? "Permit2.permit(owner, PermitBatch, sig)" : "Permit2.permit(owner, PermitSingle, sig)",
      },
      buildAddressParam("Owner", owner, chainIdHint),
      buildAddressParam("Spender", spender, chainIdHint),
    ];

    detailsList.forEach((d, idx) => {
      const amountFmt = formatAmountWithToken(d.amount, chainIdHint, d.token);
      const expTs = parseTimestampSafe(d.expiration);
      allowances.push({
        tokenAddress: d.token,
        tokenSymbol: amountFmt.symbol,
        tokenDecimals: amountFmt.decimals,
        rawAmount: d.amount.toString(),
        formattedAmount: amountFmt.formatted,
        isUnlimited: amountFmt.isUnlimited,
        expiration: expTs ?? undefined,
        nonce: String(d.nonce),
      });
      const prefix = isBatch ? ` #${idx + 1}` : "";
      params.push(buildAddressParam(`Token${prefix}`, d.token, chainIdHint));
      params.push({
        label: `Amount${prefix}`,
        value: amountFmt.formatted,
        rawValue: d.amount.toString(),
        badge: amountFmt.isUnlimited ? "UNLIMITED" : undefined,
      });
      if (expTs !== null) {
        deadlines.push({ label: `Expiration${prefix}`, timestamp: expTs });
        params.push({
          label: `Expiration${prefix}`,
          value: formatUtcTimestamp(expTs),
          rawValue: String(expTs),
        });
      }
    });

    if (sigDeadlineTs !== null) {
      deadlines.push({ label: "Signature Deadline", timestamp: sigDeadlineTs });
      params.push({
        label: "Signature Deadline",
        value: formatUtcTimestamp(sigDeadlineTs),
        rawValue: String(sigDeadlineTs),
      });
    }

    return {
      ok: true,
      data: {
        mode: "calldata",
        kind: isBatch ? "PERMIT2_BATCH_CALLDATA" : "PERMIT2_PERMIT_CALLDATA",
        kindLabel: isBatch
          ? `Permit2 Batch Calldata (${allowances.length} Tokens)`
          : "Permit2 Single Permit Calldata",
        functionName: "permit",
        domain,
        owner,
        ...enrichSpender(spender, chainIdHint),
        allowances,
        deadlines,
        params,
        hasDomainChainId: true,
        hasDomainVerifyingContract: true,
      },
    };
  }

  return {
    ok: false,
    error: "Decoded calldata did not match a supported signature or approval layout.",
  };
}

export function decodePayload(
  mode: InputMode,
  input: string,
  chainIdHint?: number
): DecodeResult {
  return mode === "eip712" ? decodeEip712Json(input) : decodeRawCalldata(input, chainIdHint);
}
