const SUPABASE_URL = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

console.log('🔍 Checking nft_metadata for is_listed = true...\n');

const resp = await fetch(
  `${SUPABASE_URL}/rest/v1/nft_metadata?select=*&is_listed=eq.true`,
  {
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
    }
  }
);

const listed = await resp.json();

if (Array.isArray(listed)) {
  console.log(`✅ Found ${listed.length} NFTs with is_listed = true\n`);
  
  listed.forEach((item, i) => {
    console.log(`${i+1}. ${item.name}`);
    console.log(`   Contract: ${item.collection_address}`);
    console.log(`   Token ID: ${item.token_id}`);
    console.log(`   Price: ${item.price}`);
    console.log(`   Owner: ${item.owner_address}`);
    console.log('');
  });
} else {
  console.log('Error:', listed);
}

// Check marketplace_items
console.log('\n🔍 Checking marketplace_items...\n');

const itemsResp = await fetch(
  `${SUPABASE_URL}/rest/v1/marketplace_items?select=*&is_active=eq.true`,
  {
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
    }
  }
);

const items = await itemsResp.json();

if (Array.isArray(items)) {
  console.log(`✅ Found ${items.length} active items in marketplace_items\n`);
  
  items.forEach((item, i) => {
    console.log(`${i+1}. Token: ${item.token_id}`);
    console.log(`   Contract: ${item.contract_address}`);
    console.log(`   Price: ${item.price}`);
    console.log(`   Seller: ${item.seller_wallet_address}`);
    console.log(`   Updated: ${item.updated_at}`);
    console.log('');
  });
}
