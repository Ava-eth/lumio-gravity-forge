import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';

// Load environment variables from .env file
const envContent = readFileSync('.env', 'utf8');
const envVars = Object.fromEntries(
  envContent.split('\n')
    .filter(line => line && !line.startsWith('#'))
    .map(line => {
      const [key, ...valueParts] = line.split('=');
      return [key, valueParts.join('=').replace(/^"|"$/g, '')];
    })
);

const supabase = createClient(
  envVars.VITE_SUPABASE_URL,
  envVars.VITE_SUPABASE_PUBLISHABLE_KEY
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
