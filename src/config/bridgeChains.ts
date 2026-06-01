/**
 * Bridge-only chain definitions for wagmi.
 * These chains are ONLY used for the Bridge/Swap module (LI.FI).
 * The rest of the app (marketplace, launchpad) stays on Gravity + Base.
 */

import type { Chain } from 'viem';

export const ethereum = {
  id: 1,
  name: 'Ethereum',
  nativeCurrency: { decimals: 18, name: 'Ether', symbol: 'ETH' },
  rpcUrls: { default: { http: ['https://eth.llamarpc.com', 'https://rpc.ankr.com/eth'] } },
  blockExplorers: { default: { name: 'Etherscan', url: 'https://etherscan.io' } },
} as const satisfies Chain;

export const arbitrum = {
  id: 42161,
  name: 'Arbitrum One',
  nativeCurrency: { decimals: 18, name: 'Ether', symbol: 'ETH' },
  rpcUrls: { default: { http: ['https://arb1.arbitrum.io/rpc', 'https://rpc.ankr.com/arbitrum'] } },
  blockExplorers: { default: { name: 'Arbiscan', url: 'https://arbiscan.io' } },
} as const satisfies Chain;

export const optimism = {
  id: 10,
  name: 'OP Mainnet',
  nativeCurrency: { decimals: 18, name: 'Ether', symbol: 'ETH' },
  rpcUrls: { default: { http: ['https://mainnet.optimism.io', 'https://rpc.ankr.com/optimism'] } },
  blockExplorers: { default: { name: 'Optimistic Etherscan', url: 'https://optimistic.etherscan.io' } },
} as const satisfies Chain;

export const bsc = {
  id: 56,
  name: 'BNB Smart Chain',
  nativeCurrency: { decimals: 18, name: 'BNB', symbol: 'BNB' },
  rpcUrls: { default: { http: ['https://bsc-dataseed.binance.org', 'https://rpc.ankr.com/bsc'] } },
  blockExplorers: { default: { name: 'BscScan', url: 'https://bscscan.com' } },
} as const satisfies Chain;

export const polygon = {
  id: 137,
  name: 'Polygon',
  nativeCurrency: { decimals: 18, name: 'MATIC', symbol: 'POL' },
  rpcUrls: { default: { http: ['https://polygon-rpc.com', 'https://rpc.ankr.com/polygon'] } },
  blockExplorers: { default: { name: 'PolygonScan', url: 'https://polygonscan.com' } },
} as const satisfies Chain;

export const avalanche = {
  id: 43114,
  name: 'Avalanche',
  nativeCurrency: { decimals: 18, name: 'AVAX', symbol: 'AVAX' },
  rpcUrls: { default: { http: ['https://api.avax.network/ext/bc/C/rpc'] } },
  blockExplorers: { default: { name: 'SnowTrace', url: 'https://snowtrace.io' } },
} as const satisfies Chain;

export const fantom = {
  id: 250,
  name: 'Fantom',
  nativeCurrency: { decimals: 18, name: 'FTM', symbol: 'FTM' },
  rpcUrls: { default: { http: ['https://rpc.ftm.tools', 'https://rpc.ankr.com/fantom'] } },
  blockExplorers: { default: { name: 'FtmScan', url: 'https://ftmscan.com' } },
} as const satisfies Chain;

export const gnosis = {
  id: 100,
  name: 'Gnosis',
  nativeCurrency: { decimals: 18, name: 'xDAI', symbol: 'xDAI' },
  rpcUrls: { default: { http: ['https://rpc.gnosischain.com'] } },
  blockExplorers: { default: { name: 'GnosisScan', url: 'https://gnosisscan.io' } },
} as const satisfies Chain;

export const zkSync = {
  id: 324,
  name: 'zkSync Era',
  nativeCurrency: { decimals: 18, name: 'Ether', symbol: 'ETH' },
  rpcUrls: { default: { http: ['https://mainnet.era.zksync.io'] } },
  blockExplorers: { default: { name: 'zkSync Explorer', url: 'https://explorer.zksync.io' } },
} as const satisfies Chain;

export const linea = {
  id: 59144,
  name: 'Linea',
  nativeCurrency: { decimals: 18, name: 'Ether', symbol: 'ETH' },
  rpcUrls: { default: { http: ['https://rpc.linea.build'] } },
  blockExplorers: { default: { name: 'LineaScan', url: 'https://lineascan.build' } },
} as const satisfies Chain;

export const scroll = {
  id: 534352,
  name: 'Scroll',
  nativeCurrency: { decimals: 18, name: 'Ether', symbol: 'ETH' },
  rpcUrls: { default: { http: ['https://rpc.scroll.io'] } },
  blockExplorers: { default: { name: 'ScrollScan', url: 'https://scrollscan.com' } },
} as const satisfies Chain;

export const mantle = {
  id: 5000,
  name: 'Mantle',
  nativeCurrency: { decimals: 18, name: 'MNT', symbol: 'MNT' },
  rpcUrls: { default: { http: ['https://rpc.mantle.xyz'] } },
  blockExplorers: { default: { name: 'Mantle Explorer', url: 'https://explorer.mantle.xyz' } },
} as const satisfies Chain;

export const celo = {
  id: 42220,
  name: 'Celo',
  nativeCurrency: { decimals: 18, name: 'CELO', symbol: 'CELO' },
  rpcUrls: { default: { http: ['https://forno.celo.org'] } },
  blockExplorers: { default: { name: 'CeloScan', url: 'https://celoscan.io' } },
} as const satisfies Chain;

export const blast = {
  id: 81457,
  name: 'Blast',
  nativeCurrency: { decimals: 18, name: 'Ether', symbol: 'ETH' },
  rpcUrls: { default: { http: ['https://rpc.blast.io'] } },
  blockExplorers: { default: { name: 'BlastScan', url: 'https://blastscan.io' } },
} as const satisfies Chain;

export const mode = {
  id: 34443,
  name: 'Mode',
  nativeCurrency: { decimals: 18, name: 'Ether', symbol: 'ETH' },
  rpcUrls: { default: { http: ['https://mainnet.mode.network'] } },
  blockExplorers: { default: { name: 'Mode Explorer', url: 'https://explorer.mode.network' } },
} as const satisfies Chain;

export const somnia = {
  id: 5031,
  name: 'Somnia',
  nativeCurrency: { decimals: 18, name: 'Somnia', symbol: 'SOMI' },
  rpcUrls: { default: { http: ['https://api.infra.mainnet.somnia.network', 'https://rpc.somnia.network'] } },
  blockExplorers: { default: { name: 'Somnia Explorer', url: 'https://explorer.somnia.network' } },
} as const satisfies Chain;

/**
 * All bridge-only chains (excludes Gravity & Base which are in chains.ts).
 * These are added to wagmi config so switchChainAsync works in the bridge.
 */
export const BRIDGE_ONLY_CHAINS = [
  ethereum,
  arbitrum,
  optimism,
  bsc,
  polygon,
  avalanche,
  fantom,
  gnosis,
  zkSync,
  linea,
  scroll,
  mantle,
  celo,
  blast,
  mode,
  somnia,
] as const;
