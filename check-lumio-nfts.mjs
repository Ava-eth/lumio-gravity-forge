import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://iqxyypxuudvpxrlfuvqs.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlxeHl5cHh1dWR2cHhybGZ1dnFzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzIzNTY0OTYsImV4cCI6MjA0NzkzMjQ5Nn0.sBipFVW3wVNX4k5NtrBwqTFDXery4mwGT3yTt8Yvnvw'
);

async function check() {
  // Search for Lumio #1 and #2 NFTs
  const { data: nfts, error: nftError } = await supabase
    .from('nft_metadata')
    .select('*')
    .ilike('name', '%Lumio%')
    .in('token_id', [1, 2])
    .order('token_id');
  
  console.log('\n📦 NFTs named Lumio #1 or #2:');
  if (nftError) {
    console.error('Error:', nftError);
  } else {
    console.log(JSON.stringify(nfts, null, 2));
  }
  
  // Check marketplace_items
  if (nfts && nfts.length > 0) {
    for (const nft of nfts) {
      const { data: listings, error: listError } = await supabase
        .from('marketplace_items')
        .select('*')
        .eq('collection_address', nft.collection_address)
        .eq('token_id', nft.token_id);
      
      console.log(`\n🏪 Marketplace listings for ${nft.name} (collection: ${nft.collection_address}, token: ${nft.token_id}):`);
      console.log(JSON.stringify(listings, null, 2));
    }
  }
  
  // Also check external_marketplace_items
  if (nfts && nfts.length > 0) {
    for (const nft of nfts) {
      const { data: extListings, error: extError } = await supabase
        .from('external_marketplace_items')
        .select('*')
        .eq('token_address', nft.collection_address)
        .eq('token_id', nft.token_id);
      
      console.log(`\n🌐 External marketplace listings for ${nft.name}:`);
      console.log(JSON.stringify(extListings, null, 2));
    }
  }
}

check();
