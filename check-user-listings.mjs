// Check user's listed NFTs from different sources
const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

// User's wallet address (Lumio user from screenshot)
const wallet = '0xb38d4bBb5adedA67c1Ad0f0e40d4ED08E28ada7'.toLowerCase();

console.log('🔍 Checking listings for wallet:', wallet, '\n');

// 1. Check marketplace_items table directly
console.log('=== 1. marketplace_items table ===');
const itemsResponse = await fetch(
  `${supabaseUrl}/rest/v1/marketplace_items?seller_address=ilike.${wallet}&select=*`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);
const items = await itemsResponse.json();
console.log('Total records:', Array.isArray(items) ? items.length : 'ERROR');
if (Array.isArray(items)) {
  const active = items.filter(i => i.status === 'active');
  console.log('Active listings:', active.length);
  active.forEach(i => console.log(`  - ${i.collection_address}/${i.token_id} @ ${i.price}`));
}

// 2. Check nft_enriched_view (what hook uses)
console.log('\n=== 2. nft_enriched_view with has_active_listing ===');
const viewResponse = await fetch(
  `${supabaseUrl}/rest/v1/nft_enriched_view?has_active_listing=eq.true&or=(lumio_seller_address.ilike.${wallet},external_seller_address.ilike.${wallet})&select=*`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);
const viewData = await viewResponse.json();
console.log('Records from view:', Array.isArray(viewData) ? viewData.length : 'ERROR');
if (Array.isArray(viewData)) {
  viewData.forEach(v => console.log(`  - ${v.collection_address}/${v.token_id} (lumio_active=${v.lumio_is_active}, external_active=${v.external_is_active})`));
}

// 3. Check external_marketplace_items
console.log('\n=== 3. external_marketplace_items table ===');
const extResponse = await fetch(
  `${supabaseUrl}/rest/v1/external_marketplace_items?seller_address=ilike.${wallet}&is_active=eq.true&select=*`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);
const extData = await extResponse.json();
console.log('Active external listings:', Array.isArray(extData) ? extData.length : 'ERROR');
if (Array.isArray(extData)) {
  extData.forEach(e => console.log(`  - ${e.collection_address}/${e.token_id} @ ${e.price}`));
}

// 4. Check what NFTs user owns with is_listed flag
console.log('\n=== 4. nft_metadata where owner + is_listed ===');
const nftResponse = await fetch(
  `${supabaseUrl}/rest/v1/nft_metadata?owner_address=ilike.${wallet}&is_listed=eq.true&select=collection_address,token_id,name,is_listed`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);
const nftData = await nftResponse.json();
console.log('NFTs with is_listed=true:', Array.isArray(nftData) ? nftData.length : 'ERROR');
if (Array.isArray(nftData)) {
  nftData.forEach(n => console.log(`  - ${n.collection_address}/${n.token_id} (${n.name})`));
}

// 5. Check marketplace_items - all sellers
console.log('\n=== 5. ALL active marketplace_items (any seller) ===');
const allItemsResponse = await fetch(
  `${supabaseUrl}/rest/v1/marketplace_items?status=eq.active&select=collection_address,token_id,seller_address,price&limit=50`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);
const allItems = await allItemsResponse.json();
console.log('All active listings:', Array.isArray(allItems) ? allItems.length : 'ERROR');
if (Array.isArray(allItems)) {
  allItems.forEach(i => console.log(`  - ${i.collection_address?.slice(0,10)}.../${i.token_id} by ${i.seller_address?.slice(0,10)}... @ ${i.price}`));
}
