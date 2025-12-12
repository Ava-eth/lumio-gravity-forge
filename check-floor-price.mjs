import { createClient } from '@supabase/supabase-js';

const client = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co', 
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzQ1MjU1MTMsImV4cCI6MjA1MDEwMTUxM30.ydGc59HrrJyuafP7nrDvE5mLVaSK8mMt5t8_JJQDDCE'
);

const collectionAddr = '0x74316de712d9db0eb8c2f247ff7689154def6c7b';

console.log('Checking collection:', collectionAddr);
console.log('');

// Check all marketplace listings for this collection
const { data: listings, error } = await client
  .from('marketplace_items')
  .select('*')
  .eq('contract_address', collectionAddr.toLowerCase())
  .order('price', { ascending: true });

console.log('=== All Marketplace Listings ===');
console.log('Total listings:', listings?.length || 0);
if (listings) {
  for (const l of listings) {
    console.log(`TokenID: ${l.token_id} | Price: ${l.price} G | Active: ${l.is_active} | Type: ${l.listing_type}`);
  }
}

// Check active listings only
const { data: activeListings } = await client
  .from('marketplace_items')
  .select('price, token_id, is_active')
  .eq('contract_address', collectionAddr.toLowerCase())
  .eq('is_active', true)
  .order('price', { ascending: true });

console.log('\n=== Active Listings Only ===');
console.log('Active count:', activeListings?.length || 0);
if (activeListings) {
  for (const l of activeListings) {
    console.log(`TokenID: ${l.token_id} | Price: ${l.price} G`);
  }
}

// Check floor price cache
const { data: cache } = await client
  .from('collection_floor_price_cache')
  .select('*')
  .eq('collection_address', collectionAddr.toLowerCase())
  .order('recorded_at', { ascending: false })
  .limit(5);

console.log('\n=== Floor Price Cache ===');
if (cache && cache.length > 0) {
  for (const c of cache) {
    console.log(`Floor: ${c.floor_price} G | Recorded: ${c.recorded_at}`);
  }
} else {
  console.log('No cache entries found');
}

// Also check with listing_type = 'fixed'
const { data: fixedListings } = await client
  .from('marketplace_items')
  .select('price, token_id, is_active, listing_type')
  .eq('contract_address', collectionAddr.toLowerCase())
  .eq('is_active', true)
  .eq('listing_type', 'fixed')
  .order('price', { ascending: true });

console.log('\n=== Active FIXED Listings ===');
console.log('Fixed listings count:', fixedListings?.length || 0);
if (fixedListings) {
  for (const l of fixedListings) {
    console.log(`TokenID: ${l.token_id} | Price: ${l.price} G | Type: ${l.listing_type}`);
  }
}

// Check what the actual floor should be
if (fixedListings && fixedListings.length > 0) {
  console.log('\n=== Calculated Floor Price ===');
  console.log('Floor should be:', fixedListings[0].price, 'G');
} else if (activeListings && activeListings.length > 0) {
  console.log('\n=== Calculated Floor Price ===');
  console.log('Floor should be:', activeListings[0].price, 'G');
} else {
  console.log('\n=== No active listings - cannot calculate floor ===');
}
