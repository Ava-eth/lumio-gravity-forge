import { createConfig, http } from 'wagmi'
import { gravity } from 'wagmi/chains'
import { metaMask, walletConnect, injected } from 'wagmi/connectors'

// Define Gravity network chain
const gravityChain = {
  id: 1625,
  name: 'Gravity',
  nativeCurrency: {
    decimals: 18,
    name: 'Gravity',
    symbol: 'G',
  },
  rpcUrls: {
    default: {
      http: ['https://rpc.gravity.xyz'],
    },
  },
  blockExplorers: {
    default: { name: 'Explorer', url: 'https://explorer.gravity.xyz' },
  },
} as const

export const config = createConfig({
  chains: [gravityChain],
  connectors: [
    metaMask(),
    walletConnect({ 
      projectId: process.env.VITE_WALLETCONNECT_PROJECT_ID || 'your-project-id',
    }),
    injected(),
  ],
  transports: {
    [gravityChain.id]: http(),
  },
})

// Contract addresses (deploy your contract and update these)
export const MARKETPLACE_CONTRACT_ADDRESS = process.env.VITE_MARKETPLACE_CONTRACT_ADDRESS || "0x..."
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