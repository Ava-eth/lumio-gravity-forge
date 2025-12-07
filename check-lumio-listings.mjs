const SUPABASE_URL = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

console.log('🔍 Checking for Lumio #1 and #2 NFTs...\n');

// Search for NFTs with "Lumio" in the name
const nftsResponse = await fetch(
  `${SUPABASE_URL}/rest/v1/nft_metadata?name=ilike.*Lumio*&token_id=in.(1,2)&order=token_id.asc`,
  {
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
    }
  }
);

const nfts = await nftsResponse.json();

if (!Array.isArray(nfts) || nfts.length === 0) {
  console.log('❌ No NFTs found with "Lumio" in name and token_id 1 or 2');
  process.exit(0);
}

console.log(`✅ Found ${nfts.length} Lumio NFT(s):\n`);

for (const nft of nfts) {
  console.log(`\n📦 ${nft.name || 'Unnamed'}`);
  console.log(`   Collection: ${nft.collection_address}`);
  console.log(`   Token ID: ${nft.token_id}`);
  console.log(`   Owner: ${nft.owner_address || 'N/A'}`);
  console.log(`   Is Listed: ${nft.is_listed}`);
  console.log(`   Price: ${nft.price || 'N/A'}`);
  
  // Check marketplace_items
  const marketplaceResponse = await fetch(
    `${SUPABASE_URL}/rest/v1/marketplace_items?collection_address=eq.${nft.collection_address}&token_id=eq.${nft.token_id}`,
    {
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
      }
    }
  );
  
  const marketplaceItems = await marketplaceResponse.json();
  console.log(`\n   🏪 Marketplace Items (${marketplaceItems.length}):`);
  if (marketplaceItems.length > 0) {
    marketplaceItems.forEach((item, i) => {
      console.log(`      ${i + 1}. ID: ${item.id}, Active: ${item.is_active}, Price: ${item.price}, Type: ${item.listing_type}`);
    });
  }
  
  // Check external_marketplace_items
  const externalResponse = await fetch(
    `${SUPABASE_URL}/rest/v1/external_marketplace_items?token_address=eq.${nft.collection_address}&token_id=eq.${nft.token_id}`,
    {
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
      }
    }
  );
  
  const externalItems = await externalResponse.json();
  console.log(`\n   🌐 External Marketplace Items (${externalItems.length}):`);
  if (externalItems.length > 0) {
    externalItems.forEach((item, i) => {
      console.log(`      ${i + 1}. ID: ${item.id}, Active: ${item.is_active}, Price: ${item.price_per_unit}, Seller: ${item.seller}`);
    });
  }
}

console.log('\n\n💡 Cleanup options:');
console.log('1. Delist NFTs on blockchain (if owner wallet is available)');
console.log('2. Delete stale database records (marketplace_items / external_marketplace_items)');
console.log('3. Update nft_metadata.is_listed to false');
