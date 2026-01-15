import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://yfnxxowydxardbdablor.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlmbnh4b3d5ZHhhcmRiZGFibG9yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzQzNjg0NTksImV4cCI6MjA0OTk0NDQ1OX0.LaKY3sQRpVtm3zCphlMXSVVIFW3LMQf5fhm5KBq5oK0'
);

const collectionAddress = '0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de';

async function checkMetadata() {
  console.log(`\n📦 Checking NFT metadata for collection: ${collectionAddress}\n`);
  
  const { data, error } = await supabase
    .from('nft_metadata')
    .select('token_id, name, image_url, metadata_uri')
    .eq('collection_address', collectionAddress.toLowerCase())
    .order('token_id', { ascending: true });
  
  if (error) {
    console.error('❌ Error:', error);
    return;
  }
  
  if (!data || data.length === 0) {
    console.log('No NFTs found in nft_metadata table for this collection');
    return;
  }
  
  console.log(`Found ${data.length} NFTs:\n`);
  
  data.forEach(nft => {
    const isOldUrl = nft.image_url?.includes('/4.png');
    const marker = isOldUrl ? '⚠️ OLD' : '✅';
    console.log(`${marker} Token #${nft.token_id}: ${nft.name}`);
    console.log(`   Image: ${nft.image_url}`);
    console.log(`   URI: ${nft.metadata_uri}\n`);
  });
}

checkMetadata();
