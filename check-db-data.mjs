const galxeAddress = '0x7b64d4cc248fd06b95899a9b74c3ec27cb2d94c0';
const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

console.log('🔍 Checking external_marketplace_items for Galxe collection...\n');

// Check raw data
const itemsResponse = await fetch(
  `${supabaseUrl}/rest/v1/external_marketplace_items?collection_address=eq.${galxeAddress}&order=updated_at.desc&limit=5&select=*`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

const items = await itemsResponse.json();

if (Array.isArray(items)) {
  console.log(`✅ Found ${items.length} items in external_marketplace_items:\n`);
  if (items.length > 0) {
    items.forEach((item, i) => {
      console.log(`Item ${i + 1}:`);
      console.log(`  Token ID: ${item.token_id}`);
      console.log(`  Price: ${item.price}`);
      console.log(`  Is Active: ${item.is_active}`);
      console.log(`  Listing Status: ${item.listing_status}`);
      console.log(`  List ID: ${item.list_id}`);
      console.log(`  Block: ${item.block_number}\n`);
    });
  } else {
    console.log('❌ No items found!\n');
  }
} else {
  console.log('❌ Error:', items);
}

// Check stats function
console.log('\n🔍 Calling get_external_collection_stats()...\n');

const statsResponse = await fetch(
  `${supabaseUrl}/rest/v1/rpc/get_external_collection_stats`,
  {
    method: 'POST',
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ p_collection_address: galxeAddress }),
  }
);

const stats = await statsResponse.json();
console.log('✅ Stats result:', stats);
if (Array.isArray(stats) && stats[0]) {
  console.log(`  Collection: ${stats[0].collection_address}`);
  console.log(`  Total Listed: ${stats[0].total_listed}`);
  console.log(`  Floor Price: ${stats[0].floor_price}`);
  console.log(`  Total Volume: ${stats[0].total_volume}`);
  console.log(`  Avg Price: ${stats[0].avg_price}`);
}
