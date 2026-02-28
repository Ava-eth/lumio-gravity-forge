import { createConfig, http } from 'wagmi'
import { metaMask, walletConnect, injected } from 'wagmi/connectors'
import { gravityChain, baseChain } from './chains'

// Re-export for backward compatibility
export { gravityChain, baseChain } from './chains'

export const config = createConfig({
  chains: [gravityChain, baseChain],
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
  transports: {
    [gravityChain.id]: http(),
    [baseChain.id]: http(),
  },
})

// Marketplace contract details - Use src/config/contracts.ts instead
// Removed duplicate definitions that were causing wallet decoding issues