import { createPublicClient, http } from 'viem';

const RPC_URL = 'https://rpc.gravity.xyz';
const MARKETPLACE_ADDRESS = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473';

const publicClient = createPublicClient({
  transport: http(RPC_URL),
});

const MARKETPLACE_ABI = [
  {
    inputs: [
      { name: "collection", type: "address" },
      { name: "tokenId", type: "uint256" },
    ],
    name: "getListingWithURI",
    outputs: [
      {
        components: [
          { name: "collection", type: "address" },
          { name: "tokenId", type: "uint256" },
          { name: "seller", type: "address" },
          { name: "price", type: "uint256" },
          { name: "active", type: "bool" },
          { name: "isPrivate", type: "bool" },
          { name: "allowedBuyer", type: "address" },
        ],
        name: "listing",
        type: "tuple",
      },
      { name: "tokenURI", type: "string" },
    ],
    stateMutability: "view",
    type: "function",
  },
];

console.log('🔍 Checking known listed NFTs on blockchain...\n');

// These are from nft_metadata where is_listed = true
const nftsToCheck = [
  { contract: '0x529e680ed9042765d1d3b306934193b7c6e8a924', tokenId: 0, name: 'Lumio #0' },
  { contract: '0x74316de712d9db0eb8c2f247ff7689154def6c7b', tokenId: 2, name: 'The Oracle #2' },
  { contract: '0x74316de712d9db0eb8c2f247ff7689154def6c7b', tokenId: 0, name: 'The Commander #0' },
];

for (const nft of nftsToCheck) {
  console.log(`\nChecking: ${nft.name}`);
  console.log(`Contract: ${nft.contract}`);
  console.log(`Token ID: ${nft.tokenId}\n`);
  
  try {
    // Check listing
    const result = await publicClient.readContract({
      address: MARKETPLACE_ADDRESS,
      abi: MARKETPLACE_ABI,
      functionName: 'getListingWithURI',
      args: [nft.contract, BigInt(nft.tokenId)],
    });

    const [listing, tokenURI] = result;

    console.log(`📋 Listing:`);
    console.log(`  Active: ${listing.active}`);
    console.log(`  Seller: ${listing.seller}`);
    console.log(`  Price: ${(Number(listing.price) / 1e18)} G`);
    console.log(`  Private: ${listing.isPrivate}`);

    // Check auction
    const auction = await publicClient.readContract({
      address: MARKETPLACE_ADDRESS,
      abi: MARKETPLACE_ABI,
      functionName: 'auctions',
      args: [nft.contract, BigInt(nft.tokenId)],
    });

    const [auctionSeller, startPrice, highestBid, highestBidder, endTime, auctionActive] = auction;

    console.log(`🔨 Auction:`);
    console.log(`  Active: ${auctionActive}`);
    if (auctionActive) {
      console.log(`  Seller: ${auctionSeller}`);
      console.log(`  Start Price: ${(Number(startPrice) / 1e18)} G`);
      console.log(`  Highest Bid: ${(Number(highestBid) / 1e18)} G`);
      console.log(`  Ends: ${new Date(Number(endTime) * 1000).toLocaleString()}`);
    }
  } catch (error) {
    console.log(`❌ Error:`, error.message);
  }
}
