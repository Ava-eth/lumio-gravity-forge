// Test script to verify floor price data for Lumio Factory collections

const SUPABASE_URL = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

console.log('🧪 Testing Floor Price Fix for Lumio Factory Collections\n');

// Step 1: Get a Lumio Factory collection
const collectionsResp = await fetch(
  `${SUPABASE_URL}/rest/v1/user_contracts?select=contract_address,contract_name&limit=5`,
  {
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
    }
  }
);

const collections = await collectionsResp.json();
console.log('📦 Sample Lumio Factory Collections:');
collections.forEach(c => console.log(`  - ${c.contract_name}: ${c.contract_address}`));

if (collections.length === 0) {
  console.log('\n⚠️ No Lumio Factory collections found');
  process.exit(0);
}

const testCollection = collections[0];
console.log(`\n🎯 Testing collection: ${testCollection.contract_name} (${testCollection.contract_address})\n`);

// Step 2: Check marketplace_items for this collection
const marketplaceResp = await fetch(
  `${SUPABASE_URL}/rest/v1/marketplace_items?contract_address=eq.${testCollection.contract_address.toLowerCase()}&is_active=eq.true&listing_type=eq.fixed_price&order=price.asc&limit=5`,
  {
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
    }
  }
);

const marketplaceItems = await marketplaceResp.json();
console.log('🏪 Lumio Marketplace Items (marketplace_items table):');
if (marketplaceItems.length > 0) {
  marketplaceItems.forEach((item, i) => {
    console.log(`  ${i + 1}. Token #${item.token_id} - ${item.price} G (seller: ${item.seller_wallet_address?.slice(0, 8)}...)`);
  });
  console.log(`\n✅ Floor Price: ${marketplaceItems[0].price} G (Token #${marketplaceItems[0].token_id})`);
} else {
  console.log('  ❌ No active listings found');
}

// Step 3: Check external_marketplace_items (should be empty for Lumio collections)
const externalResp = await fetch(
  `${SUPABASE_URL}/rest/v1/external_marketplace_items?collection_address=eq.${testCollection.contract_address.toLowerCase()}&is_active=eq.true&order=price.asc&limit=5`,
  {
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
    }
  }
);

const externalItems = await externalResp.json();
console.log('\n🌐 External Marketplace Items (external_marketplace_items table):');
if (externalItems.length > 0) {
  externalItems.forEach((item, i) => {
    console.log(`  ${i + 1}. Token #${item.token_id} - ${item.price} G`);
  });
} else {
  console.log('  ✅ Empty (as expected for Lumio Factory collections)');
}

console.log('\n📊 Summary:');
console.log(`  - Lumio marketplace items: ${marketplaceItems.length}`);
console.log(`  - External marketplace items: ${externalItems.length}`);
console.log(`  - Floor should be: ${marketplaceItems.length > 0 ? marketplaceItems[0].price + ' G' : 'N/A'}`);

console.log('\n✨ Test complete! The new hook should fetch this data with auto-refresh every 2 minutes.');
