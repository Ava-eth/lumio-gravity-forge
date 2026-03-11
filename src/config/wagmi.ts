import { createConfig, http } from 'wagmi'
import { metaMask, walletConnect, injected } from 'wagmi/connectors'
import { gravityChain, baseChain, monadChain } from './chains'
import { BRIDGE_ONLY_CHAINS } from './bridgeChains'

// Re-export for backward compatibility
export { gravityChain, baseChain, monadChain } from './chains'

/**
 * All chains: app chains (Gravity, Base) + bridge-only chains.
 * Bridge-only chains are included so wagmi's switchChainAsync works
 * when users need to sign bridge transactions on other networks.
 * The rest of the app still uses isSupportedChain() to restrict to Gravity+Base.
 */
const allChains = [gravityChain, baseChain, monadChain, ...BRIDGE_ONLY_CHAINS] as const;

// Build transports map for all chains
const transports: Record<number, ReturnType<typeof http>> = {};
for (const chain of allChains) {
  transports[chain.id] = http();
}

export const config = createConfig({
  chains: allChains as any, // wagmi expects readonly tuple
  connectors: [
    metaMask({
      dappMetadata: {
        name: 'LUMIO NFT Marketplace',
        url: window.location.origin,
      },
    }),
    walletConnect({ 
      projectId: "2f05a7cdc2674bb905d564890b415bb4",
      showQrModal: true,
      metadata: {
        name: 'LUMIO NFT Marketplace',
        description: 'NFT Marketplace on Gravity Chain',
        url: window.location.origin,
        icons: [`${window.location.origin}/lumio-logo.png`],
      },
      qrModalOptions: {
        themeMode: 'dark',
        themeVariables: {
          '--wcm-z-index': '9999',
        },
      },
    }),
    injected(),
  ],
  transports: transports as any,
})

// Marketplace contract details - Use src/config/contracts.ts instead
// Removed duplicate definitions that were causing wallet decoding issues
