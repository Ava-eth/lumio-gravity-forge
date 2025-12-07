const SUPABASE_URL = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

const COLLECTION = '0x4fa716c2bf5eb2ed2464f5cde11cee9ebf77f694';

console.log('🧹 Cleaning up Lumio #1 and #2 NFT listings...\n');
console.log(`Collection: ${COLLECTION}`);
console.log(`Tokens: 1, 2\n`);

// Update nft_metadata to set is_listed = false
for (const tokenId of [1, 2]) {
  const updateResponse = await fetch(
    `${SUPABASE_URL}/rest/v1/nft_metadata?collection_address=eq.${COLLECTION}&token_id=eq.${tokenId}`,
    {
      method: 'PATCH',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      },
      body: JSON.stringify({
        is_listed: false,
        price: null
      })
    }
  );
  
  const result = await updateResponse.json();
  console.log(`✅ Updated Lumio #${tokenId}:`, result);
}

console.log('\n✨ Cleanup complete! NFTs are now marked as unlisted.');
