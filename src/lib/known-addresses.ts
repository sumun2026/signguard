export interface ChainInfo {
  chainId: number;
  name: string;
  shortName: string;
  explorerBaseUrl: string;
  nativeSymbol: string;
}

export interface TokenInfo {
  symbol: string;
  name: string;
  decimals: number;
  address: string;
}

export interface ProtocolContractInfo {
  name: string;
  category: "permit2" | "marketplace" | "router";
  official: boolean;
  address: string;
}

export const SUPPORTED_CHAINS: Record<number, ChainInfo> = {
  1: {
    chainId: 1,
    name: "Ethereum Mainnet",
    shortName: "Ethereum",
    explorerBaseUrl: "https://etherscan.io",
    nativeSymbol: "ETH",
  },
  8453: {
    chainId: 8453,
    name: "Base",
    shortName: "Base",
    explorerBaseUrl: "https://basescan.org",
    nativeSymbol: "ETH",
  },
  42161: {
    chainId: 42161,
    name: "Arbitrum One",
    shortName: "Arbitrum",
    explorerBaseUrl: "https://arbiscan.io",
    nativeSymbol: "ETH",
  },
  10: {
    chainId: 10,
    name: "Optimism",
    shortName: "Optimism",
    explorerBaseUrl: "https://optimistic.etherscan.io",
    nativeSymbol: "ETH",
  },
  137: {
    chainId: 137,
    name: "Polygon",
    shortName: "Polygon",
    explorerBaseUrl: "https://polygonscan.com",
    nativeSymbol: "POL",
  },
  11155111: {
    chainId: 11155111,
    name: "Sepolia Testnet",
    shortName: "Sepolia",
    explorerBaseUrl: "https://sepolia.etherscan.io",
    nativeSymbol: "ETH",
  },
};

export const KNOWN_PROTOCOL_CONTRACTS: Record<string, ProtocolContractInfo> = {
  "0x000000000022d473030f116ddee9f6b43ac78ba3": {
    name: "Uniswap Permit2",
    category: "permit2",
    official: true,
    address: "0x000000000022D473030F116dDEE9F6B43aC78BA3",
  },
  "0x0000000000000068f116a894984e2db1123eb395": {
    name: "OpenSea Seaport 1.6",
    category: "marketplace",
    official: true,
    address: "0x0000000000000068F116a894984e2DB1123eB395",
  },
  "0x00000000000000adc04c56bf30ac9d3c0aaf14dc": {
    name: "OpenSea Seaport 1.5",
    category: "marketplace",
    official: true,
    address: "0x00000000000000ADc04C56Bf30aC9d3c0aAF14dC",
  },
};

export const KNOWN_TOKENS: Record<number, Record<string, TokenInfo>> = {
  1: {
    "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48": {
      symbol: "USDC",
      name: "USD Coin",
      decimals: 6,
      address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    },
    "0xdac17f958d2ee523a2206206994597c13d831ec7": {
      symbol: "USDT",
      name: "Tether USD",
      decimals: 6,
      address: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
    },
    "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2": {
      symbol: "WETH",
      name: "Wrapped Ether",
      decimals: 18,
      address: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
    },
    "0x6b175474e89094c44da98b954eedeac495271d0f": {
      symbol: "DAI",
      name: "Dai Stablecoin",
      decimals: 18,
      address: "0x6B175474E89094C44Da98b954EedeAC495271d0F",
    },
  },
  8453: {
    "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913": {
      symbol: "USDC",
      name: "USD Coin",
      decimals: 6,
      address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    },
    "0xfde4c96c8593536e31f229ea8f37b2ada2699bb2": {
      symbol: "USDT",
      name: "Bridged Tether USD",
      decimals: 6,
      address: "0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2",
    },
    "0x4200000000000000000000000000000000000006": {
      symbol: "WETH",
      name: "Wrapped Ether",
      decimals: 18,
      address: "0x4200000000000000000000000000000000000006",
    },
    "0x50c5725949a6f0c72e6c4a641f24049a917db0cb": {
      symbol: "DAI",
      name: "Dai Stablecoin",
      decimals: 18,
      address: "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb",
    },
  },
  42161: {
    "0xaf88d065e77c8cc2239327c5edb3a432268e5831": {
      symbol: "USDC",
      name: "USD Coin",
      decimals: 6,
      address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
    },
    "0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9": {
      symbol: "USDT",
      name: "Tether USD",
      decimals: 6,
      address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
    },
    "0x82af49447d8a07e3bd95bd0d56f35241523fbab1": {
      symbol: "WETH",
      name: "Wrapped Ether",
      decimals: 18,
      address: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
    },
    "0xda10009cbd5d07dd0cecc66161fc93d7c9000da1": {
      symbol: "DAI",
      name: "Dai Stablecoin",
      decimals: 18,
      address: "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1",
    },
  },
  10: {
    "0x0b2c639c533813f4aa9d7837caf62653d097ff85": {
      symbol: "USDC",
      name: "USD Coin",
      decimals: 6,
      address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85",
    },
    "0x94b008aa00579c1307b0ef2c499ad98a8ce58e58": {
      symbol: "USDT",
      name: "Tether USD",
      decimals: 6,
      address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58",
    },
    "0x4200000000000000000000000000000000000006": {
      symbol: "WETH",
      name: "Wrapped Ether",
      decimals: 18,
      address: "0x4200000000000000000000000000000000000006",
    },
    "0xda10009cbd5d07dd0cecc66161fc93d7c9000da1": {
      symbol: "DAI",
      name: "Dai Stablecoin",
      decimals: 18,
      address: "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1",
    },
  },
  137: {
    "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359": {
      symbol: "USDC",
      name: "USD Coin",
      decimals: 6,
      address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
    },
    "0xc2132d05d31c914a87c6611c10748aeb04b58e8f": {
      symbol: "USDT",
      name: "Tether USD",
      decimals: 6,
      address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
    },
    "0x7ceb23fd6bc0add59e62ac25578270cff1b9f619": {
      symbol: "WETH",
      name: "Wrapped Ether",
      decimals: 18,
      address: "0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619",
    },
    "0x8f3cf7ad23cd3cadbd9735aff958023239c6a063": {
      symbol: "DAI",
      name: "Dai Stablecoin",
      decimals: 18,
      address: "0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063",
    },
  },
  11155111: {
    "0x1c7d4b196cb0c7b01d743fbc6116a902379c7238": {
      symbol: "USDC",
      name: "USD Coin (Sepolia)",
      decimals: 6,
      address: "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238",
    },
    "0xfff9976782d46cc05630d1f6ebab18b2324d6b14": {
      symbol: "WETH",
      name: "Wrapped Ether (Sepolia)",
      decimals: 18,
      address: "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14",
    },
  },
};

export function getChainInfo(chainId?: number | null): ChainInfo | null {
  if (chainId === undefined || chainId === null) return null;
  return SUPPORTED_CHAINS[chainId] ?? null;
}

export function getExplorerAddressUrl(
  chainId: number | null | undefined,
  address: string
): string {
  const chain = getChainInfo(chainId);
  const base = chain?.explorerBaseUrl ?? "https://etherscan.io";
  return `${base}/address/${address}`;
}

export function lookupToken(
  chainId: number | null | undefined,
  address: string | null | undefined
): TokenInfo | null {
  if (!address) return null;
  const lower = address.toLowerCase();
  if (chainId && KNOWN_TOKENS[chainId]?.[lower]) {
    return KNOWN_TOKENS[chainId][lower];
  }
  for (const chainTokens of Object.values(KNOWN_TOKENS)) {
    if (chainTokens[lower]) {
      return chainTokens[lower];
    }
  }
  return null;
}

export function lookupProtocolContract(
  address: string | null | undefined
): ProtocolContractInfo | null {
  if (!address) return null;
  return KNOWN_PROTOCOL_CONTRACTS[address.toLowerCase()] ?? null;
}

export function shortenAddress(address: string): string {
  if (address.length < 12) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}
