import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

const wallet = '0xb38d03ec41c4381aa8df782903901ef1146dada7';

console.log(`\n📊 Checking stats for ${wallet}\n`);

// Check cached values
const { data: cachedData, error: cachedError } = await supabase
  .from('users')
  .select('wallet_address, cached_portfolio_value, cached_followers_count, stats_last_updated_at')
  .eq('wallet_address', wallet)
  .single();

if (cachedError) {
  console.log('❌ Error:', cachedError.message);
} else if (!cachedData) {
  console.log('❌ User not found in database');
} else {
  console.log('✅ Cached Stats:');
  console.log(`   Portfolio Value: ${cachedData.cached_portfolio_value || 0} G`);
  console.log(`   Followers: ${cachedData.cached_followers_count || 0}`);
  console.log(`   Last Updated: ${cachedData.stats_last_updated_at || 'Never'}`);
}

// Check how many NFTs they have
const { data: nfts, error: nftsError } = await supabase
  .from('nft_enriched_view')
  .select('token_id, collection_address, owner_address')
  .eq('owner_address', wallet);

if (!nftsError && nfts) {
  console.log(`\n📦 NFTs Owned: ${nfts.length}`);
  if (nfts.length > 0) {
    console.log('   First 5 NFTs:');
    nfts.slice(0, 5).forEach(nft => {
      console.log(`   - Collection: ${nft.collection_address.slice(0, 10)}... Token: ${nft.token_id}`);
    });
  }
}

// Check marketplace listings with floor prices
const { data: listings, error: listingsError } = await supabase
  .from('marketplace_items')
  .select('collection_address, price')
  .order('price', { ascending: true });

if (!listingsError && listings) {
  console.log(`\n🏪 Total Marketplace Listings: ${listings.length}`);
  
  // Get unique collections from user's NFTs
  const userCollections = [...new Set(nfts?.map(n => n.collection_address.toLowerCase()) || [])];
  
  if (userCollections.length > 0) {
    console.log(`\n💰 Floor Prices for Your Collections:`);
    userCollections.forEach(collection => {
      const floorItem = listings.find(l => l.collection_address.toLowerCase() === collection);
      if (floorItem) {
        console.log(`   ${collection.slice(0, 10)}...: ${floorItem.price} G`);
      } else {
        console.log(`   ${collection.slice(0, 10)}...: No listings`);
      }
    });
  }
}
