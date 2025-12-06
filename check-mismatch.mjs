const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

console.log('🔍 Checking marketplace_items vs nft_metadata...\n');

// Get active Lumio marketplace items
const miResponse = await fetch(
  `${supabaseUrl}/rest/v1/marketplace_items?is_active=eq.true&order=updated_at.desc&limit=10`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

const marketplaceItems = await miResponse.json();

if (!Array.isArray(marketplaceItems)) {
  console.error('Error:', marketplaceItems);
  process.exit(1);
}

console.log(`Found ${marketplaceItems.length} active marketplace_items:\n`);

for (const mi of marketplaceItems) {
  console.log(`marketplace_items: token_id=${mi.token_id}, collection=${mi.contract_address?.slice(0,15)}..., price=${mi.price}, seller=${mi.seller_wallet_address?.slice(0,10)}`);
  
  // Check if matching nft_metadata exists
  const metaResponse = await fetch(
    `${supabaseUrl}/rest/v1/nft_metadata?collection_address=eq.${mi.contract_address}&token_id=eq.${mi.token_id}&limit=1`,
    {
      headers: {
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`,
      }
    }
  );
  
  const metadata = await metaResponse.json();
  
  if (!Array.isArray(metadata) || metadata.length === 0) {
    console.log(`  ❌ NO MATCHING nft_metadata found!\n`);
  } else {
    const nft = metadata[0];
    console.log(`  ✅ nft_metadata: name="${nft.name || 'null'}", image=${nft.image_url?.slice(0,50) || 'NONE'}`);
    console.log(`     owner_address=${nft.owner_address?.slice(0,15)}, is_listed=${nft.is_listed}\n`);
  }
}

// Now check the enriched view for Lumio items
console.log('\n--- Checking nft_enriched_view for Lumio listings ---\n');

const viewResponse = await fetch(
  `${supabaseUrl}/rest/v1/nft_enriched_view?lumio_is_active=eq.true&lumio_marketplace_id=not.is.null&order=lumio_marketplace_price.asc&limit=10`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

const viewData = await viewResponse.json();

if (!Array.isArray(viewData)) {
  console.log('View error:', viewData);
} else {
  console.log(`View returned ${viewData.length} Lumio listings:\n`);
  
  for (const item of viewData) {
    console.log(`View: token_id=${item.token_id}, collection=${item.collection_address?.slice(0,15)}...`);
    console.log(`  name="${item.name || 'null'}", image=${item.image_url?.slice(0,50) || 'NONE'}`);
    console.log(`  lumio_marketplace_id=${item.lumio_marketplace_id}, lumio_price=${item.lumio_marketplace_price}`);
    console.log(`  lumio_seller=${item.lumio_seller_address?.slice(0,15)}...\n`);
  }
}
