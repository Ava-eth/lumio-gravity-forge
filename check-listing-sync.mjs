import { createClient } from '@supabase/supabase-js';
import { createPublicClient, http } from 'viem';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co', 
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzQ1MjU1MTMsImV4cCI6MjA1MDEwMTUxM30.ydGc59HrrJyuafP7nrDvE5mLVaSK8mMt5t8_JJQDDCE'
);

const gravityChain = {
  id: 1625,
  name: 'Gravity',
  nativeCurrency: { name: 'G', symbol: 'G', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } },
};

const publicClient = createPublicClient({
  chain: gravityChain,
  transport: http('https://rpc.gravity.xyz'),
});

// Marketplace V2 ABI for checking listings
const MARKETPLACE_V2_ABI = [
  {
    inputs: [{ name: 'collection', type: 'address' }, { name: 'tokenId', type: 'uint256' }],
    name: 'listings',
    outputs: [
      { name: 'seller', type: 'address' },
      { name: 'price', type: 'uint256' },
      { name: 'active', type: 'bool' },
      { name: 'isPrivate', type: 'bool' },
      { name: 'allowedBuyer', type: 'address' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
];

const MARKETPLACE_V1_ADDRESS = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473';
const MARKETPLACE_V2_ADDRESS = '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140';

const collectionAddr = process.argv[2] || '0x74316de712d9db0eb8c2f247ff7689154def6c7b';

console.log('=== Checking Listing Sync for Collection ===');
console.log('Collection:', collectionAddr);
console.log('');

// Get all "active" listings from database for this collection
const { data: dbListings, error } = await supabase
  .from('marketplace_items')
  .select('*')
  .eq('contract_address', collectionAddr.toLowerCase())
  .eq('is_active', true)
  .order('price', { ascending: true });

if (error) {
  console.error('Error fetching from DB:', error);
  process.exit(1);
}

console.log('=== Database Active Listings ===');
console.log('Total active in DB:', dbListings?.length || 0);
console.log('');

if (!dbListings || dbListings.length === 0) {
  console.log('No active listings in database');
  process.exit(0);
}

// Check each DB listing against blockchain
console.log('=== Checking Each Listing On-Chain ===');
console.log('');

const outOfSync = [];
const inSync = [];

for (const listing of dbListings) {
  const tokenId = listing.token_id;
  const dbPrice = listing.price;
  const marketplaceContract = listing.marketplace_contract || MARKETPLACE_V2_ADDRESS;
  
  console.log(`TokenID ${tokenId}:`);
  console.log(`  DB Price: ${dbPrice} G`);
  console.log(`  DB Marketplace: ${marketplaceContract}`);
  
  try {
    // Check V2 marketplace first
    const v2Listing = await publicClient.readContract({
      address: MARKETPLACE_V2_ADDRESS,
      abi: MARKETPLACE_V2_ABI,
      functionName: 'listings',
      args: [collectionAddr, BigInt(tokenId)],
    });
    
    const [seller, price, active] = v2Listing;
    const priceInG = Number(price) / 1e18;
    
    console.log(`  V2 On-Chain: seller=${seller.slice(0,10)}..., price=${priceInG} G, active=${active}`);
    
    if (active) {
      if (Math.abs(priceInG - dbPrice) < 0.01) {
        console.log(`  ✅ IN SYNC`);
        inSync.push({ tokenId, dbPrice, onChainPrice: priceInG });
      } else {
        console.log(`  ⚠️ PRICE MISMATCH: DB=${dbPrice} vs Chain=${priceInG}`);
        outOfSync.push({ tokenId, issue: 'price_mismatch', dbPrice, onChainPrice: priceInG });
      }
    } else {
      // Check V1 marketplace
      const v1Listing = await publicClient.readContract({
        address: MARKETPLACE_V1_ADDRESS,
        abi: MARKETPLACE_V2_ABI,
        functionName: 'listings',
        args: [collectionAddr, BigInt(tokenId)],
      });
      
      const [v1Seller, v1Price, v1Active] = v1Listing;
      const v1PriceInG = Number(v1Price) / 1e18;
      
      console.log(`  V1 On-Chain: seller=${v1Seller.slice(0,10)}..., price=${v1PriceInG} G, active=${v1Active}`);
      
      if (v1Active) {
        if (Math.abs(v1PriceInG - dbPrice) < 0.01) {
          console.log(`  ✅ IN SYNC (V1)`);
          inSync.push({ tokenId, dbPrice, onChainPrice: v1PriceInG, marketplace: 'V1' });
        } else {
          console.log(`  ⚠️ PRICE MISMATCH: DB=${dbPrice} vs Chain=${v1PriceInG}`);
          outOfSync.push({ tokenId, issue: 'price_mismatch', dbPrice, onChainPrice: v1PriceInG });
        }
      } else {
        console.log(`  ❌ OUT OF SYNC: DB says active but NOT listed on-chain!`);
        outOfSync.push({ tokenId, issue: 'not_listed_onchain', dbPrice });
      }
    }
  } catch (err) {
    console.log(`  ❌ ERROR checking on-chain:`, err.message);
    outOfSync.push({ tokenId, issue: 'error', error: err.message });
  }
  
  console.log('');
}

console.log('=== SUMMARY ===');
console.log(`In Sync: ${inSync.length}`);
console.log(`Out of Sync: ${outOfSync.length}`);

if (outOfSync.length > 0) {
  console.log('');
  console.log('=== OUT OF SYNC ITEMS ===');
  for (const item of outOfSync) {
    console.log(`TokenID ${item.tokenId}: ${item.issue} (DB price: ${item.dbPrice} G)`);
  }
  
  console.log('');
  console.log('=== FLOOR PRICE IMPACT ===');
  const dbFloor = Math.min(...dbListings.map(l => l.price));
  const validListings = inSync.filter(l => l.onChainPrice > 0);
  const realFloor = validListings.length > 0 ? Math.min(...validListings.map(l => l.onChainPrice)) : 0;
  
  console.log(`DB Floor (includes stale): ${dbFloor} G`);
  console.log(`Real Floor (on-chain verified): ${realFloor} G`);
  
  if (dbFloor !== realFloor) {
    console.log(`⚠️ Floor price is WRONG by ${Math.abs(realFloor - dbFloor)} G!`);
  }
}
