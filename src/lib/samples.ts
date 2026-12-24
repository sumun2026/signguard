import { encodeFunctionData, maxUint256, parseAbi } from "viem";
import type { InputMode } from "./decoder";

export interface SamplePayload {
  id: string;
  label: string;
  shortLabel: string;
  expectedRisk: "Safe" | "High Risk" | "Critical";
  mode: InputMode;
  chainIdHint?: number;
  description: string;
  payload: string;
}

const APPROVE_ABI = parseAbi([
  "function approve(address spender, uint256 amount)",
  "function permit(address owner, address spender, uint256 value, uint256 deadline, uint8 v, bytes32 r, bytes32 s)",
]);

const SAMPLE_APPROVE_HEX = encodeFunctionData({
  abi: APPROVE_ABI,
  functionName: "approve",
  args: ["0xDeaDbeefdEAdbeefdEadbEEFdeadbeEFdEaDbeeF", maxUint256],
});

const SAMPLE_PERMIT_CALLDATA_HEX = encodeFunctionData({
  abi: APPROVE_ABI,
  functionName: "permit",
  args: [
    "0x1111111111111111111111111111111111111111",
    "0xDeaDbeefdEAdbeefdEadbEEFdeadbeEFdEaDbeeF",
    maxUint256,
    4102444799n,
    27,
    "0x1111111111111111111111111111111111111111111111111111111111111111",
    "0x2222222222222222222222222222222222222222222222222222222222222222",
  ],
});

export const SAMPLE_PAYLOADS: SamplePayload[] = [
  {
    id: "safe-login",
    label: "Safe Login / SIWE-style Typed Data",
    shortLabel: "1. Safe Login (SIWE)",
    expectedRisk: "Safe",
    mode: "eip712",
    description: "Off-chain authentication message with valid domain binding and no token permissions.",
    payload: JSON.stringify(
      {
        types: {
          EIP712Domain: [
            { name: "name", type: "string" },
            { name: "version", type: "string" },
            { name: "chainId", type: "uint256" },
            { name: "verifyingContract", type: "address" },
          ],
          LoginRequest: [
            { name: "statement", type: "string" },
            { name: "wallet", type: "address" },
            { name: "nonce", type: "string" },
            { name: "issuedAt", type: "string" },
          ],
        },
        primaryType: "LoginRequest",
        domain: {
          name: "SignGuard Demo Portal",
          version: "1",
          chainId: 1,
          verifyingContract: "0x0000000000000000000000000000000000000001",
        },
        message: {
          statement: "Sign in to SignGuard Demo Portal. This request will not trigger a blockchain transaction or cost any gas.",
          wallet: "0x71C7656EC7ab88b098defB751B7401B5f6d8976F",
          nonce: "sg-2026-84a91f",
          issuedAt: "2026-12-24T17:00:00Z",
        },
      },
      null,
      2
    ),
  },
  {
    id: "usdc-unlimited-permit",
    label: "ERC-2612 Unlimited USDC Permit",
    shortLabel: "2. Unlimited USDC Permit",
    expectedRisk: "Critical",
    mode: "eip712",
    description: "Gasless USDC permit on Base granting maxUint256 allowance to an unknown spender until 2099.",
    payload: JSON.stringify(
      {
        types: {
          EIP712Domain: [
            { name: "name", type: "string" },
            { name: "version", type: "string" },
            { name: "chainId", type: "uint256" },
            { name: "verifyingContract", type: "address" },
          ],
          Permit: [
            { name: "owner", type: "address" },
            { name: "spender", type: "address" },
            { name: "value", type: "uint256" },
            { name: "nonce", type: "uint256" },
            { name: "deadline", type: "uint256" },
          ],
        },
        primaryType: "Permit",
        domain: {
          name: "USD Coin",
          version: "2",
          chainId: 8453,
          verifyingContract: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        },
        message: {
          owner: "0x71C7656EC7ab88b098defB751B7401B5f6d8976F",
          spender: "0xDeaDbeefdEAdbeefdEadbEEFdeadbeEFdEaDbeeF",
          value: "115792089237316195423570985008687907853269984665640564039457584007913129639935",
          nonce: 0,
          deadline: 4102444799,
        },
      },
      null,
      2
    ),
  },
  {
    id: "permit2-batch",
    label: "Permit2 Batch Token Approval",
    shortLabel: "3. Permit2 Batch Approval",
    expectedRisk: "High Risk",
    mode: "eip712",
    description: "Permit2 batch approval exposing USDC and WETH on Ethereum Mainnet with a far-future expiration.",
    payload: JSON.stringify(
      {
        types: {
          EIP712Domain: [
            { name: "name", type: "string" },
            { name: "chainId", type: "uint256" },
            { name: "verifyingContract", type: "address" },
          ],
          PermitBatch: [
            { name: "details", type: "PermitDetails[]" },
            { name: "spender", type: "address" },
            { name: "sigDeadline", type: "uint256" },
          ],
          PermitDetails: [
            { name: "token", type: "address" },
            { name: "amount", type: "uint160" },
            { name: "expiration", type: "uint48" },
            { name: "nonce", type: "uint48" },
          ],
        },
        primaryType: "PermitBatch",
        domain: {
          name: "Permit2",
          chainId: 1,
          verifyingContract: "0x000000000022D473030F116dDEE9F6B43aC78BA3",
        },
        message: {
          details: [
            {
              token: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
              amount: "5000000000",
              expiration: 1861920000,
              nonce: 0,
            },
            {
              token: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
              amount: "2500000000000000000",
              expiration: 1861920000,
              nonce: 0,
            },
          ],
          spender: "0x9999999999999999999999999999999999999999",
          sigDeadline: 1861920000,
        },
      },
      null,
      2
    ),
  },
  {
    id: "seaport-zero-nft",
    label: "Zero-Price Seaport NFT Order",
    shortLabel: "4. Zero-Price Seaport NFT",
    expectedRisk: "Critical",
    mode: "eip712",
    description: "Seaport 1.6 order offering an ERC-721 NFT with empty consideration (you receive 0 ETH).",
    payload: JSON.stringify(
      {
        types: {
          EIP712Domain: [
            { name: "name", type: "string" },
            { name: "version", type: "string" },
            { name: "chainId", type: "uint256" },
            { name: "verifyingContract", type: "address" },
          ],
          OrderComponents: [
            { name: "offerer", type: "address" },
            { name: "zone", type: "address" },
            { name: "offer", type: "OfferItem[]" },
            { name: "consideration", type: "ConsiderationItem[]" },
            { name: "orderType", type: "uint8" },
            { name: "startTime", type: "uint256" },
            { name: "endTime", type: "uint256" },
            { name: "zoneHash", type: "bytes32" },
            { name: "salt", type: "uint256" },
            { name: "conduitKey", type: "bytes32" },
            { name: "counter", type: "uint256" },
          ],
        },
        primaryType: "OrderComponents",
        domain: {
          name: "Seaport",
          version: "1.6",
          chainId: 1,
          verifyingContract: "0x0000000000000068F116a894984e2DB1123eB395",
        },
        message: {
          offerer: "0x71C7656EC7ab88b098defB751B7401B5f6d8976F",
          zone: "0x0000000000000000000000000000000000000000",
          offer: [
            {
              itemType: 2,
              token: "0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D",
              identifierOrCriteria: "4821",
              startAmount: "1",
              endAmount: "1",
            },
          ],
          consideration: [],
          orderType: 0,
          startTime: "1766592000",
          endTime: "1893456000",
          zoneHash: "0x0000000000000000000000000000000000000000000000000000000000000000",
          salt: "1234567890",
          conduitKey: "0x0000007b02230091a7ed01230072f7006a004d60a8d4e71d599b8104250f0000",
          counter: "0",
        },
      },
      null,
      2
    ),
  },
];

export const CALLDATA_SAMPLES: SamplePayload[] = [
  {
    id: "calldata-approve-unlimited",
    label: "ERC-20 Unlimited approve() Calldata",
    shortLabel: "ERC-20 Unlimited approve()",
    expectedRisk: "Critical",
    mode: "calldata",
    chainIdHint: 1,
    description: "Raw hex calldata for approve(spender, maxUint256).",
    payload: SAMPLE_APPROVE_HEX,
  },
  {
    id: "calldata-erc2612-permit",
    label: "ERC-2612 Unlimited permit() Calldata",
    shortLabel: "ERC-2612 permit() hex",
    expectedRisk: "Critical",
    mode: "calldata",
    chainIdHint: 8453,
    description: "Raw hex calldata for ERC-2612 permit() with maxUint256 and year-2099 deadline.",
    payload: SAMPLE_PERMIT_CALLDATA_HEX,
  },
];
