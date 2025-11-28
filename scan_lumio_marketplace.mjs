import { createPublicClient, http, parseAbi } from 'viem';

const RPC_URL = 'https://rpc.gravity.xyz';
const MARKETPLACE_ADDRESS = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473';

const publicClient = createPublicClient({
  transport: http(RPC_URL),
});

const MARKETPLACE_ABI = parseAbi([
  'function listings(address collection, uint256 tokenId) view returns (address seller, uint256 price, bool active, bool isPrivate, address allowedBuyer)',
  'function auctions(address collection, uint256 tokenId) view returns (address seller, uint256 startPrice, uint256 highestBid, address highestBidder, uint256 endTime, bool active)',
]);

console.log('🔍 Scanning LumioMarketplace for active listings...\n');
console.log(`Marketplace: ${MARKETPLACE_ADDRESS}\n`);

// Get collections from nft_metadata
const SUPABASE_URL = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

const resp = await fetch(
  `${SUPABASE_URL}/rest/v1/nft_metadata?select=collection_address,token_id,name`,
  {
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
    }
  }
);

const nfts = await resp.json();
console.log(`✅ Found ${nfts.length} NFTs in nft_metadata\n`);

const activeListings = [];
const activeAuctions = [];

for (const nft of nfts) {
  try {
    // Check listing
    const listing = await publicClient.readContract({
      address: MARKETPLACE_ADDRESS,
      abi: MARKETPLACE_ABI,
      functionName: 'listings',
      args: [nft.collection_address, BigInt(nft.token_id)],
    });

    const [seller, price, active, isPrivate, allowedBuyer] = listing;

    if (active) {
      activeListings.push({
        collection: nft.collection_address,
        tokenId: nft.token_id,
        name: nft.name,
        seller,
        price: (Number(price) / 1e18).toString(),
        isPrivate,
        allowedBuyer,
      });
      console.log(`✅ LISTING: ${nft.name} (#${nft.token_id}) - ${(Number(price) / 1e18)} G`);
      console.log(`   Seller: ${seller}`);
      console.log(`   Private: ${isPrivate}`);
    }

    // Check auction
    const auction = await publicClient.readContract({
      address: MARKETPLACE_ADDRESS,
      abi: MARKETPLACE_ABI,
      functionName: 'auctions',
      args: [nft.collection_address, BigInt(nft.token_id)],
    });

    const [auctionSeller, startPrice, highestBid, highestBidder, endTime, auctionActive] = auction;

    if (auctionActive) {
      activeAuctions.push({
        collection: nft.collection_address,
        tokenId: nft.token_id,
        name: nft.name,
        seller: auctionSeller,
        startPrice: (Number(startPrice) / 1e18).toString(),
        highestBid: (Number(highestBid) / 1e18).toString(),
        highestBidder,
        endTime: new Date(Number(endTime) * 1000).toISOString(),
      });
      console.log(`🔨 AUCTION: ${nft.name} (#${nft.token_id})`);
      console.log(`   Start: ${(Number(startPrice) / 1e18)} G, Highest: ${(Number(highestBid) / 1e18)} G`);
      console.log(`   Ends: ${new Date(Number(endTime) * 1000).toLocaleString()}`);
    }
  } catch (error) {
    // Skip errors (likely not listed)
  }
}

console.log('\n📊 SUMMARY:');
console.log(`Active Listings: ${activeListings.length}`);
console.log(`Active Auctions: ${activeAuctions.length}`);

if (activeListings.length > 0) {
  console.log('\n=== ACTIVE LISTINGS ===');
  activeListings.forEach(l => {
    console.log(`- ${l.name}: ${l.price} G (seller: ${l.seller.slice(0,10)}...)`);
  });
}

if (activeAuctions.length > 0) {
  console.log('\n=== ACTIVE AUCTIONS ===');
  activeAuctions.forEach(a => {
    console.log(`- ${a.name}: ${a.highestBid} G (ends: ${new Date(a.endTime).toLocaleString()})`);
  });
}
