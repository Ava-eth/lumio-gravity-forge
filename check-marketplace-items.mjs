const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

console.log('🔍 Checking marketplace_items table...\n');

// Check marketplace_items
const itemsResponse = await fetch(
  `${supabaseUrl}/rest/v1/marketplace_items?select=*&order=created_at.desc&limit=20`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

const items = await itemsResponse.json();

if (Array.isArray(items)) {
  console.log(`✅ Found ${items.length} items in marketplace_items table:\n`);
  
  items.forEach((item, i) => {
    console.log(`Item ${i + 1}:`);
    console.log(`  ID: ${item.id}`);
    console.log(`  NFT ID: ${item.nft_id}`);
    console.log(`  Contract: ${item.contract_address}`);
    console.log(`  Token ID: ${item.token_id}`);
    console.log(`  Price: ${item.price}`);
    console.log(`  Listing Type: ${item.listing_type}`);
    console.log(`  Is Active: ${item.is_active}`);
    console.log(`  Seller: ${item.seller_wallet_address}`);
    console.log(`  Created: ${item.created_at}`);
    console.log('');
  });
  
  // Count active listings
  const activeFixed = items.filter(i => i.is_active && i.listing_type === 'fixed_price').length;
  const activeAuction = items.filter(i => i.is_active && i.listing_type === 'auction').length;
  
  console.log(`\n📊 Summary:`);
  console.log(`  Active Fixed Price: ${activeFixed}`);
  console.log(`  Active Auctions: ${activeAuction}`);
  console.log(`  Total Active: ${activeFixed + activeAuction}`);
} else {
  console.log('❌ Error:', items);
}

// Also check external_marketplace_items for comparison
console.log('\n\n🔍 Checking external_marketplace_items for comparison...\n');

const externalResponse = await fetch(
  `${supabaseUrl}/rest/v1/external_marketplace_items?select=*&eq.is_active=true&limit=10`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

const externalItems = await externalResponse.json();

if (Array.isArray(externalItems)) {
  console.log(`✅ Found ${externalItems.length} active external items:\n`);
  
  externalItems.forEach((item, i) => {
    console.log(`External ${i + 1}:`);
    console.log(`  Collection: ${item.collection_address}`);
    console.log(`  Token ID: ${item.token_id}`);
    console.log(`  Price: ${item.price}`);
    console.log(`  Type: ${item.listing_type}`);
    console.log('');
  });
}
