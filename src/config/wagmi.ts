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

// Contract addresses
export const MARKETPLACE_CONTRACT_ADDRESS = "0x9C7BEBa8F6eF6643aBd725e45a4E8387eF260649"
export const MARKETPLACE_ABI = [
  // Add your contract ABI here - this is a simplified version
  "function createToken(string memory tokenURI, uint256 price, uint24 royaltyPoints, uint256 expirationTime, bool createAuction, uint256 auctionDuration) public payable returns (uint256)",
  "function createMarketSale(uint256 tokenId) public payable",
  "function createAuction(uint256 tokenId, uint256 startPrice, uint256 reservePrice, uint256 duration) public payable",
  "function placeBid(uint256 auctionId) public payable",
  "function endAuction(uint256 auctionId) public",
  "function fetchMarketItems() public view returns (tuple(uint256,address,address,uint256,bool,uint256,uint256,address,uint24,bool,uint256)[])",
  "function getActiveAuctions() public view returns (tuple(uint256,uint256,address,uint256,uint256,uint256,uint256,address,uint256,bool)[])",
  "function listingFee() public view returns (uint256)",
  "event MarketItemCreated(uint256 indexed tokenId, address seller, address owner, uint256 price, bool sold, uint256 expirationTime, address creator, uint24 royaltyPoints)",
  "event AuctionCreated(uint256 indexed auctionId, uint256 indexed tokenId, address seller, uint256 startPrice, uint256 reservePrice, uint256 startTime, uint256 endTime)",
  "event NewBid(uint256 indexed auctionId, address bidder, uint256 amount)",
  "event AuctionEnded(uint256 indexed auctionId, address winner, uint256 winningBid)"
] as const