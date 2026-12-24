import { describe, expect, it } from "vitest";
import { encodeFunctionData, maxUint160, maxUint256, parseAbi } from "viem";
import { decodeEip712Json, decodeRawCalldata } from "@/lib/decoder";
import { analyzeSignature } from "@/lib/risk";
import { generateMarkdownReport, generatePlainTextSummary } from "@/lib/report";
import { CALLDATA_SAMPLES, SAMPLE_PAYLOADS } from "@/lib/samples";

const FIXED_NOW = 1_798_100_000; // Dec 24, 2026 UTC

describe("SignGuard Decoder & Risk Engine", () => {
  it("decodes ERC-2612 Permit JSON with Base USDC metadata and flags unlimited + far-future deadline", () => {
    const sample = SAMPLE_PAYLOADS.find((s) => s.id === "usdc-unlimited-permit")!;
    const result = decodeEip712Json(sample.payload);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.kind).toBe("ERC2612_PERMIT");
    expect(result.data.domain.chainId).toBe(8453);
    expect(result.data.domain.chainName).toBe("Base");
    expect(result.data.allowances[0].tokenSymbol).toBe("USDC");
    expect(result.data.allowances[0].isUnlimited).toBe(true);
    expect(result.data.spenderExplorerUrl).toContain("https://basescan.org/address/");

    const risk = analyzeSignature(result.data, FIXED_NOW);
    expect(risk.verdict).toBe("Critical");
    expect(risk.score).toBeGreaterThanOrEqual(75);
    expect(risk.summary).toContain("UNLIMITED");
    expect(risk.summary).toContain("USDC");
    expect(risk.summary).toContain("Base");
    expect(risk.redFlags.map((f) => f.id)).toEqual(
      expect.arrayContaining(["UNLIMITED_APPROVAL", "FAR_FUTURE_EXPIRATION", "UNKNOWN_SPENDER"])
    );
  });

  it("decodes Permit2 PermitSingle with maxUint160", () => {
    const payload = JSON.stringify({
      primaryType: "PermitSingle",
      domain: {
        name: "Permit2",
        chainId: 1,
        verifyingContract: "0x000000000022D473030F116dDEE9F6B43aC78BA3",
      },
      message: {
        details: {
          token: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
          amount: maxUint160.toString(),
          expiration: FIXED_NOW + 3600,
          nonce: 1,
        },
        spender: "0x000000000022D473030F116dDEE9F6B43aC78BA3",
        sigDeadline: FIXED_NOW + 3600,
      },
    });

    const result = decodeEip712Json(payload);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.kind).toBe("PERMIT2_SINGLE");
    expect(result.data.allowances[0].isUnlimited).toBe(true);
    expect(result.data.allowances[0].tokenSymbol).toBe("USDC");
    expect(result.data.spenderLabel).toContain("Uniswap Permit2");

    const risk = analyzeSignature(result.data, FIXED_NOW);
    expect(risk.redFlags.some((f) => f.id === "UNLIMITED_APPROVAL")).toBe(true);
    expect(risk.redFlags.some((f) => f.id === "KNOWN_PROTOCOL_SPENDER")).toBe(true);
    expect(risk.redFlags.some((f) => f.id === "UNKNOWN_SPENDER")).toBe(false);
  });

  it("decodes Permit2 PermitBatch JSON and flags batch exposure + far-future expiration", () => {
    const sample = SAMPLE_PAYLOADS.find((s) => s.id === "permit2-batch")!;
    const result = decodeEip712Json(sample.payload);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.kind).toBe("PERMIT2_BATCH");
    expect(result.data.allowances).toHaveLength(2);
    expect(result.data.allowances[0].formattedAmount).toBe("5,000 USDC");
    expect(result.data.allowances[1].formattedAmount).toBe("2.5 WETH");

    const risk = analyzeSignature(result.data, FIXED_NOW);
    expect(risk.verdict).toBe("High Risk");
    expect(risk.redFlags.map((f) => f.id)).toEqual(
      expect.arrayContaining(["BATCH_TOKEN_EXPOSURE", "FAR_FUTURE_EXPIRATION", "UNKNOWN_SPENDER"])
    );
  });

  it("decodes Permit2 PermitTransferFrom and PermitBatchTransferFrom", () => {
    const singleTransfer = JSON.stringify({
      primaryType: "PermitTransferFrom",
      domain: {
        name: "Permit2",
        chainId: 42161,
        verifyingContract: "0x000000000022D473030F116dDEE9F6B43aC78BA3",
      },
      message: {
        permitted: {
          token: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
          amount: "250000000",
        },
        spender: "0x3333333333333333333333333333333333333333",
        nonce: "42",
        deadline: FIXED_NOW + 1800,
      },
    });

    const singleRes = decodeEip712Json(singleTransfer);
    expect(singleRes.ok).toBe(true);
    if (singleRes.ok) {
      expect(singleRes.data.kind).toBe("PERMIT2_TRANSFER_FROM");
      expect(singleRes.data.allowances[0].formattedAmount).toBe("250 USDC");
      expect(singleRes.data.spenderExplorerUrl).toContain("https://arbiscan.io/address/");
    }

    const batchTransfer = JSON.stringify({
      primaryType: "PermitBatchTransferFrom",
      domain: {
        name: "Permit2",
        chainId: 10,
        verifyingContract: "0x000000000022D473030F116dDEE9F6B43aC78BA3",
      },
      message: {
        permitted: [
          { token: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", amount: "1000000000" },
          { token: "0x4200000000000000000000000000000000000006", amount: "1000000000000000000" },
        ],
        spender: "0x4444444444444444444444444444444444444444",
        nonce: "9",
        deadline: FIXED_NOW + 1800,
      },
    });

    const batchRes = decodeEip712Json(batchTransfer);
    expect(batchRes.ok).toBe(true);
    if (batchRes.ok) {
      expect(batchRes.data.kind).toBe("PERMIT2_BATCH_TRANSFER_FROM");
      expect(batchRes.data.allowances).toHaveLength(2);
      expect(batchRes.data.allowances[0].formattedAmount).toBe("1,000 USDC");
      expect(batchRes.data.allowances[1].formattedAmount).toBe("1 WETH");
    }
  });

  it("decodes raw approve(address, uint256) hex calldata via viem", () => {
    const abi = parseAbi(["function approve(address spender, uint256 amount)"]);
    const hex = encodeFunctionData({
      abi,
      functionName: "approve",
      args: ["0xDeaDbeefdEAdbeefdEadbEEFdeadbeEFdEaDbeeF", maxUint256],
    });

    const result = decodeRawCalldata(hex, 8453);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.kind).toBe("ERC20_APPROVE_CALLDATA");
    expect(result.data.spender?.toLowerCase()).toBe("0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef");
    expect(result.data.allowances[0].isUnlimited).toBe(true);
    expect(result.data.spenderExplorerUrl).toContain("https://basescan.org/address/");

    const risk = analyzeSignature(result.data, FIXED_NOW);
    expect(risk.score).toBeGreaterThanOrEqual(70);
    expect(risk.redFlags.some((f) => f.id === "UNLIMITED_APPROVAL")).toBe(true);
  });

  it("flags already expired deadline and missing domain chainId / verifyingContract", () => {
    const payload = JSON.stringify({
      primaryType: "Permit",
      domain: {
        name: "SketchyToken",
      },
      message: {
        owner: "0x1111111111111111111111111111111111111111",
        spender: "0x2222222222222222222222222222222222222222",
        value: "1000000",
        nonce: 0,
        deadline: FIXED_NOW - 86_400 * 5,
      },
    });

    const result = decodeEip712Json(payload);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const risk = analyzeSignature(result.data, FIXED_NOW);
    expect(risk.redFlags.map((f) => f.id)).toEqual(
      expect.arrayContaining(["ALREADY_EXPIRED", "MISSING_DOMAIN_BINDING", "UNKNOWN_SPENDER"])
    );
  });

  it("flags zero-price Seaport NFT order as Critical", () => {
    const sample = SAMPLE_PAYLOADS.find((s) => s.id === "seaport-zero-nft")!;
    const result = decodeEip712Json(sample.payload);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.kind).toBe("SEAPORT_ORDER");
    expect(result.data.seaportOrder?.hasNftOffer).toBe(true);
    expect(result.data.seaportOrder?.isZeroConsiderationForOfferer).toBe(true);

    const risk = analyzeSignature(result.data, FIXED_NOW);
    expect(risk.verdict).toBe("Critical");
    expect(risk.redFlags.some((f) => f.id === "ZERO_PRICE_NFT_ORDER")).toBe(true);
  });

  it("marks Safe Login / SIWE-style typed data as Safe", () => {
    const sample = SAMPLE_PAYLOADS.find((s) => s.id === "safe-login")!;
    const result = decodeEip712Json(sample.payload);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const risk = analyzeSignature(result.data, FIXED_NOW);
    expect(risk.verdict).toBe("Safe");
    expect(risk.score).toBe(0);
    expect(risk.redFlags).toHaveLength(0);
  });

  it("handles malformed JSON and invalid hex gracefully without throwing", () => {
    const badJson = decodeEip712Json("{ not valid json");
    expect(badJson.ok).toBe(false);
    if (!badJson.ok) {
      expect(badJson.error).toMatch(/Malformed JSON/i);
    }

    const nonObject = decodeEip712Json("[1, 2, 3]");
    expect(nonObject.ok).toBe(false);

    const badHex = decodeRawCalldata("not-hex-at-all");
    expect(badHex.ok).toBe(false);
    if (!badHex.ok) {
      expect(badHex.error).toMatch(/Invalid hex/i);
    }

    const oddHex = decodeRawCalldata("0x123456789");
    expect(oddHex.ok).toBe(false);

    const unknownSelector = decodeRawCalldata("0xdeadbeef00000000000000000000000000000000");
    expect(unknownSelector.ok).toBe(false);
  });

  it("decodes all calldata samples cleanly", () => {
    for (const sample of CALLDATA_SAMPLES) {
      const res = decodeRawCalldata(sample.payload, sample.chainIdHint);
      expect(res.ok).toBe(true);
    }
  });

  it("generates complete Markdown report and plain-text summary", () => {
    const sample = SAMPLE_PAYLOADS.find((s) => s.id === "usdc-unlimited-permit")!;
    const res = decodeEip712Json(sample.payload);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const risk = analyzeSignature(res.data, FIXED_NOW);
    const md = generateMarkdownReport(res.data, risk);
    const text = generatePlainTextSummary(res.data, risk);

    expect(md).toContain("# SignGuard Signature Analysis Report");
    expect(md).toContain("**Verdict:** Critical");
    expect(md).toContain("## What This Actually Does");
    expect(md).toContain("## Domain Information");
    expect(md).toContain("## Red Flags");
    expect(md).toContain("## Decoded Parameters");
    expect(md).toContain("Nothing left your device");

    expect(text).toContain("SignGuard Verdict: CRITICAL");
    expect(text).toContain("UNLIMITED");
  });
});
