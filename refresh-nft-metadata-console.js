// Run this in browser console on your Lumio site (localhost:8080)
// This will force refresh metadata for a specific NFT

const collectionAddress = '0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de';
const tokenId = '4'; // The token with stale metadata

// Option 1: Call the sync-nft-metadata edge function
async function refreshMetadata() {
  const { supabase } = await import('/src/integrations/supabase/client.ts');
  
  console.log(`🔄 Refreshing metadata for token #${tokenId}...`);
  
  // First, check current metadata
  const { data: current } = await supabase
    .from('nft_metadata')
    .select('*')
    .eq('collection_address', collectionAddress.toLowerCase())
    .eq('token_id', tokenId)
    .single();
  
  console.log('📦 Current metadata:', current);
  
  // Call the edge function to sync fresh metadata
  const { data, error } = await supabase.functions.invoke('sync-nft-metadata', {
    body: {
      collectionAddress: collectionAddress,
      tokenId: tokenId,
      forceRefresh: true
    }
  });
  
  if (error) {
    console.error('❌ Error:', error);
    return;
  }
  
  console.log('✅ Refreshed metadata:', data);
  
  // Check updated metadata
  const { data: updated } = await supabase
    .from('nft_metadata')
    .select('*')
    .eq('collection_address', collectionAddress.toLowerCase())
    .eq('token_id', tokenId)
    .single();
  
  console.log('📦 Updated metadata:', updated);
}

refreshMetadata();
