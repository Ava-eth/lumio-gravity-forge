// One-time script to clear stale Lumio marketplace data
const SUPABASE_URL = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

console.log('🔄 Fixing stale Lumio marketplace data...\n');

// Step 1: Mark all nft_metadata as NOT listed (reset)
console.log('1️⃣  Resetting all is_listed flags in nft_metadata...');
const resetResp = await fetch(
  `${SUPABASE_URL}/rest/v1/nft_metadata`,
  {
    method: 'PATCH',
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      'Prefer': 'return=minimal',
    },
    body: JSON.stringify({
      is_listed: false,
      price: 0,
    }),
  }
);

console.log(`   ${resetResp.ok ? '✅' : '❌'} Reset is_listed flags\n`);

// Step 2: Mark all marketplace_items as inactive
console.log('2️⃣  Deactivating all marketplace_items...');
const deactivateResp = await fetch(
  `${SUPABASE_URL}/rest/v1/marketplace_items`,
  {
    method: 'PATCH',
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      'Prefer': 'return=minimal',
    },
    body: JSON.stringify({
      is_active: false,
      updated_at: new Date().toISOString(),
    }),
  }
);

console.log(`   ${deactivateResp.ok ? '✅' : '❌'} Deactivated all marketplace_items\n`);

console.log('✅ Database cleaned! All listings reset.');
console.log('\n📝 Next steps:');
console.log('   1. Add event listener for LumioMarketplace contract');
console.log('   2. Event listener will sync nft_metadata when NFTs are listed/delisted');
console.log('   3. Database trigger will automatically update marketplace_items');
