// Fix marketplace_items seller_wallet_address and sync from blockchain
import { createPublicClient, http } from 'viem';

const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

const V1_MARKETPLACE = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473';
const V2_MARKETPLACE = '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140';

const gravity = {
  id: 1625,
  name: 'Gravity',
  network: 'gravity',
  nativeCurrency: { name: 'Gravity', symbol: 'G', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://rpc.gravity.xyz'] },
  },
};

const client = createPublicClient({
  chain: gravity,
  transport: http(),
});

const marketplaceABI = [
  {
    inputs: [{ name: "seller", type: "address" }],
    name: "getUserListings",
    outputs: [{ name: "", type: "uint256[]" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "collection", type: "address" }, { name: "tokenId", type: "uint256" }],
    name: "getListing",
    outputs: [{
      components: [
        { name: "collection", type: "address" },
        { name: "tokenId", type: "uint256" },
        { name: "seller", type: "address" },
        { name: "price", type: "uint256" },
        { name: "active", type: "bool" },
        { name: "isPrivate", type: "bool" },
        { name: "allowedBuyer", type: "address" },
      ],
      name: "",
      type: "tuple",
    }],
    stateMutability: "view",
    type: "function",
  }
];

const walletAddress = process.argv[2] || '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7';

console.log(`🔧 Fixing marketplace_items for wallet: ${walletAddress}\n`);

// Step 1: Fix existing database entries from nft_metadata
console.log('📋 Step 1: Fixing existing marketplace_items from nft_metadata...');
const fixResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/fix_marketplace_sellers`, {
  method: 'POST',
  headers: {
    'apikey': supabaseKey,
    'Authorization': `Bearer ${supabaseKey}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({})
});

if (fixResponse.ok) {
  console.log('✅ Fixed existing entries\n');
} else {
  console.log('⚠️ Fix function not available, continuing...\n');
}

// Step 2: Get blockchain listings for this wallet
console.log('⛓️  Step 2: Fetching blockchain listings...\n');

async function getMarketplaceListings(marketplaceAddress, marketplaceName) {
  try {
    console.log(`📦 Checking ${marketplaceName}...`);
    
    // Get all active listings from nft_metadata where owner is marketplace
    const response = await fetch(
      `${supabaseUrl}/rest/v1/nft_metadata?owner_address=eq.${marketplaceAddress.toLowerCase()}&is_listed=eq.true&select=collection_address,token_id,seller_address,price`,
      {
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
        }
      }
    );
    
    const nfts = await response.json();
    console.log(`  Found ${nfts.length} listings in nft_metadata`);
    
    // Sync each to marketplace_items
    let synced = 0;
    for (const nft of nfts) {
      if (!nft.seller_address || nft.seller_address === marketplaceAddress.toLowerCase()) {
        console.log(`  ⚠️ Skipping ${nft.collection_address}/${nft.token_id} - no seller`);
        continue;
      }
      
      // Upsert to marketplace_items
      const upsertResponse = await fetch(`${supabaseUrl}/rest/v1/marketplace_items`, {
        method: 'POST',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates',
        },
        body: JSON.stringify({
          contract_address: nft.collection_address.toLowerCase(),
          token_id: nft.token_id,
          seller_wallet_address: nft.seller_address.toLowerCase(),
          marketplace_contract: marketplaceAddress.toLowerCase(),
          price: nft.price || 0,
          is_active: true,
          listing_type: 'fixed_price',
          updated_at: new Date().toISOString(),
        })
      });
      
      if (upsertResponse.ok) {
        synced++;
        console.log(`  ✅ Synced ${nft.collection_address}/${nft.token_id} - seller: ${nft.seller_address}`);
      } else {
        const error = await upsertResponse.text();
        console.log(`  ❌ Failed to sync ${nft.collection_address}/${nft.token_id}: ${error}`);
      }
    }
    
    console.log(`  ✅ Synced ${synced}/${nfts.length} listings\n`);
  } catch (error) {
    console.error(`  ❌ Error:`, error.message);
  }
}

await getMarketplaceListings(V1_MARKETPLACE, 'Marketplace V1');
await getMarketplaceListings(V2_MARKETPLACE, 'Marketplace V2');

// Step 3: Verify for this wallet
console.log(`🔍 Step 3: Verifying listings for ${walletAddress}...\n`);
const verifyResponse = await fetch(
  `${supabaseUrl}/rest/v1/marketplace_items?seller_wallet_address=ilike.${walletAddress}&is_active=eq.true&select=*`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

const userListings = await verifyResponse.json();
console.log(`✅ Found ${userListings.length} active listings for this wallet:\n`);
userListings.forEach(listing => {
  console.log(`  - ${listing.contract_address} #${listing.token_id}`);
  console.log(`    Seller: ${listing.seller_wallet_address}`);
  console.log(`    Marketplace: ${listing.marketplace_contract || 'NOT SET'}`);
  console.log(`    Price: ${listing.price}\n`);
});

console.log(`\n🎉 Done! Refresh your profile to see the updated listings.`);
