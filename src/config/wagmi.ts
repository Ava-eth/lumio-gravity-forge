import { createConfig, http } from 'wagmi'
import { metaMask, walletConnect, injected } from 'wagmi/connectors'

// Define Gravity Alpha Mainnet chain
export const gravityChain = {
  id: 1625,
  name: 'Gravity Alpha Mainnet',
  nativeCurrency: {
    decimals: 18,
    name: 'Gravity',
    symbol: 'G.',
  },
  rpcUrls: {
    default: {
      http: ['https://rpc.gravity.xyz'],
    },
  },
  blockExplorers: {
    default: { name: 'Explorer', url: 'https://explorer.gravity.xyz/' },
  },
} as const

export const config = createConfig({
  chains: [gravityChain],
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
  },
})

// Marketplace contract details
export const MARKETPLACE_CONTRACT_ADDRESS = '0xAa5528414ce0088f401B8E6553f94c64D36522a9'

export const MARKETPLACE_ABI = [
  {
    type: 'function',
    name: 'listNFT',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'collection', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
      { name: 'price', type: 'uint256' },
      { name: 'isPrivate', type: 'bool' },
      { name: 'allowedBuyer', type: 'address' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'delistNFT',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'collection', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'buyNFT',
    stateMutability: 'payable',
    inputs: [
      { name: 'collection', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'createAuction',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'collection', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
      { name: 'minBid', type: 'uint256' },
      { name: 'duration', type: 'uint256' },
      { name: 'isPrivate', type: 'bool' },
      { name: 'allowedBidder', type: 'address' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'placeBid',
    stateMutability: 'payable',
    inputs: [
      { name: 'collection', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'endAuction',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'collection', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'cancelAuction',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'collection', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'withdrawPending',
    stateMutability: 'nonpayable',
    inputs: [],
    outputs: [],
  },
  {
    type: 'function',
    name: 'getFactoryCollections',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'address[]' }],
  },
  {
    type: 'function',
    name: 'getNFTDetails',
    stateMutability: 'view',
    inputs: [
      { name: 'collection', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
    ],
    outputs: [
      { name: 'owner', type: 'address' },
      { name: 'price', type: 'uint256' },
      { name: 'active', type: 'bool' },
      { name: 'metadataURI', type: 'string' },
      { name: 'formattedPrice', type: 'string' },
    ],
  },
  {
    type: 'function',
    name: 'listings',
    stateMutability: 'view',
    inputs: [
      { name: 'collection', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
    ],
    outputs: [
      { name: 'collection', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
      { name: 'seller', type: 'address' },
      { name: 'price', type: 'uint256' },
      { name: 'active', type: 'bool' },
      { name: 'isPrivate', type: 'bool' },
      { name: 'allowedBuyer', type: 'address' },
    ],
  },
  {
    type: 'function',
    name: 'auctions',
    stateMutability: 'view',
    inputs: [
      { name: 'collection', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
    ],
    outputs: [
      { name: 'collection', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
      { name: 'seller', type: 'address' },
      { name: 'minBid', type: 'uint256' },
      { name: 'highestBid', type: 'uint256' },
      { name: 'highestBidder', type: 'address' },
      { name: 'endTime', type: 'uint256' },
      { name: 'active', type: 'bool' },
      { name: 'isPrivate', type: 'bool' },
      { name: 'allowedBidder', type: 'address' },
    ],
  },
  {
    type: 'function',
    name: 'pendingWithdrawals',
    stateMutability: 'view',
    inputs: [{ name: 'user', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'event',
    name: 'NFTListed',
    inputs: [
      { name: 'collection', type: 'address', indexed: true },
      { name: 'tokenId', type: 'uint256', indexed: true },
      { name: 'seller', type: 'address', indexed: false },
      { name: 'price', type: 'uint256', indexed: false },
      { name: 'isPrivate', type: 'bool', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'NFTSold',
    inputs: [
      { name: 'collection', type: 'address', indexed: true },
      { name: 'tokenId', type: 'uint256', indexed: true },
      { name: 'buyer', type: 'address', indexed: false },
      { name: 'price', type: 'uint256', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'AuctionCreated',
    inputs: [
      { name: 'collection', type: 'address', indexed: true },
      { name: 'tokenId', type: 'uint256', indexed: true },
      { name: 'minBid', type: 'uint256', indexed: false },
      { name: 'endTime', type: 'uint256', indexed: false },
      { name: 'isPrivate', type: 'bool', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'BidPlaced',
    inputs: [
      { name: 'collection', type: 'address', indexed: true },
      { name: 'tokenId', type: 'uint256', indexed: true },
      { name: 'bidder', type: 'address', indexed: false },
      { name: 'bid', type: 'uint256', indexed: false },
    ],
  },
] as const