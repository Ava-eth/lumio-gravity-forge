import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';

// Load environment variables from .env file
const envContent = readFileSync('.env', 'utf8');
const envVars = Object.fromEntries(
  envContent.split('\n')
    .filter(line => line && !line.startsWith('#'))
    .map(line => {
      const [key, ...valueParts] = line.split('=');
      return [key, valueParts.join('=').replace(/^"|"$/g, '')];
    })
);

const supabase = createClient(
  envVars.VITE_SUPABASE_URL,
  envVars.VITE_SUPABASE_PUBLISHABLE_KEY
);

const wallet = '0xb38d03ec41c4381aa8df782903901ef1146dada7';

console.log(`\n🔍 Debugging portfolio calculation for ${wallet}\n`);

// Get user's NFT collections
const { data: nfts } = await supabase
  .from('nft_enriched_view')
  .select('collection_address, token_id')
  .eq('owner_address', wallet);

const collections = {};
nfts?.forEach(nft => {
  const addr = nft.collection_address.toLowerCase();
  collections[addr] = (collections[addr] || 0) + 1;
});

console.log(`📦 User has ${nfts?.length} NFTs across ${Object.keys(collections).length} collections\n`);

let totalValue = 0;

for (const [collectionAddr, count] of Object.entries(collections)) {
  console.log(`\n📍 Collection: ${collectionAddr}`);
  console.log(`   NFTs owned: ${count}`);
  
  // Check marketplace_items
  const { data: lumioListings } = await supabase
    .from('marketplace_items')
    .select('price, is_active')
    .eq('contract_address', collectionAddr)
    .eq('is_active', true)
    .gt('price', 0)
    .order('price', { ascending: true })
    .limit(5);
  
  // Check external_marketplace_items
  const { data: externalListings } = await supabase
    .from('external_marketplace_items')
    .select('price, is_active')
    .eq('collection_address', collectionAddr)
    .eq('is_active', true)
    .gt('price', 0)
    .order('price', { ascending: true })
    .limit(5);
  
  const allPrices = [
    ...(lumioListings || []).map(l => parseFloat(l.price)),
    ...(externalListings || []).map(l => parseFloat(l.price))
  ].filter(p => p > 0);
  
  const floorPrice = allPrices.length > 0 ? Math.min(...allPrices) : null;
  
  console.log(`   Lumio listings: ${lumioListings?.length || 0} active`);
  console.log(`   External listings: ${externalListings?.length || 0} active`);
  console.log(`   Floor price: ${floorPrice || 'No listings'} G`);
  
  if (floorPrice) {
    const value = floorPrice * count;
    totalValue += value;
    console.log(`   Collection value: ${value.toFixed(2)} G`);
  }
}

console.log(`\n💰 Total Portfolio Value: ${totalValue.toFixed(2)} G`);
console.log(`   (Expected: ~63,650 G)\n`);
