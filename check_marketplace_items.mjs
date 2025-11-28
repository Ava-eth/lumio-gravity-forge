const supabaseUrl = 'https://zquxvvyuvmmfxkuyqaey.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpxdXh2dnl1dm1tZnhrdXlxYWV5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzQ5NDYyNjgsImV4cCI6MjA1MDUyMjI2OH0.p3CWCNe8WMx2FwFWh8IFCaA4Mzrg6tSl3nCUJmnIxu8';

console.log('🔍 Checking marketplace_items table...\n');

// Check all marketplace items
const itemsResponse = await fetch(
  `${supabaseUrl}/rest/v1/marketplace_items?select=*&order=updated_at.desc`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

const items = await itemsResponse.json();

if (Array.isArray(items)) {
  console.log(`✅ Found ${items.length} total items in marketplace_items\n`);
  
  const activeItems = items.filter(i => i.is_active);
  console.log(`📊 Active listings: ${activeItems.length}`);
  console.log(`📊 Inactive listings: ${items.length - activeItems.length}\n`);
  
  console.log('=== ALL MARKETPLACE ITEMS (sorted by updated_at) ===\n');
  items.forEach((item, i) => {
    console.log(`${i + 1}. ${item.listing_type === 'fixed_price' ? '💰' : '🔨'} Contract: ${item.contract_address?.slice(0, 10)}...`);
    console.log(`   Token ID: ${item.token_id}`);
    console.log(`   Price: ${item.price}`);
    console.log(`   Is Active: ${item.is_active}`);
    console.log(`   Seller: ${item.seller_wallet_address?.slice(0, 10)}...`);
    console.log(`   Updated: ${item.updated_at}`);
    console.log(`   Created: ${item.created_at}`);
    console.log('');
  });
  
  // Check if data is stale
  const latestUpdate = items.length > 0 ? new Date(items[0].updated_at) : null;
  if (latestUpdate) {
    const daysSinceUpdate = Math.floor((Date.now() - latestUpdate.getTime()) / (1000 * 60 * 60 * 24));
    console.log(`⏰ Latest update was ${daysSinceUpdate} days ago (${items[0].updated_at})`);
    if (daysSinceUpdate > 7) {
      console.log('⚠️  WARNING: Data is stale (> 7 days old)');
    }
  }
} else {
  console.log('❌ Error:', items);
}
