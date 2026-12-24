# SignGuard — Should I Sign This?

Privacy-first, 100% read-only Web3 signature and calldata decoder built with Next.js (App Router), TypeScript, Tailwind CSS, and `viem`.

Paste raw **EIP-712 typed-data JSON** (from `eth_signTypedData_v4`) or **raw hex calldata** (`approve`, `increaseAllowance`, `permit`, Permit2 `permit` / `permitBatch`) to get an instant plain-English explanation, wallet-drainer red flags, and a **Safe / Caution / High Risk / Critical** verdict.

## Key Properties

- **100% Client-Side & Offline-First**: All decoding and risk heuristics run locally in your browser via `viem`.
- **Zero Wallet Connection**: Never connects to MetaMask, Rabby, or any signer.
- **Zero Backend, Zero Database, Zero API Keys**: Deploys directly to Vercel with zero environment variables required.

## Supported Payloads

- **EIP-712 Typed Data**:
  - ERC-2612 `Permit`
  - Uniswap Permit2 `PermitSingle`, `PermitBatch`, `PermitTransferFrom`, `PermitBatchTransferFrom`
  - Seaport `OrderComponents` (flags zero-price / one-sided NFT drain orders)
  - Generic fallback for any custom EIP-712 message (including SIWE-style auth)
- **Raw Hex Calldata**:
  - ERC-20 `approve`, `increaseAllowance`
  - ERC-2612 `permit`
  - Permit2 `permit` (single & batch)
  - ERC-721 / ERC-1155 `setApprovalForAll`

## Local Verification

```bash
npm ci
npm run verify
```

`npm run verify` runs:
1. `npm run lint` (`next lint`)
2. `npm run typecheck` (`tsc --noEmit`)
3. `npm test` (`vitest run`)
4. `npm run build` (`next build`)

## License

MIT © 2026 Saddam Hossain
