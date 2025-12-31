import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

console.log('🔍 Finding listed NFTs with empty/missing images...\n');

async function findMissingImages() {
  // Get ALL active listings
  const { data: listings } = await supabase
    .from('external_marketplace_items')
    .select('collection_address, token_id, price, seller_address')
    .eq('is_active', true);

  console.log(`Total active listings: ${listings.length}\n`);

  const emptyImages = [];
  const withImages = [];

  for (const item of listings) {
    const { data: meta } = await supabase
      .from('nft_metadata')
      .select('name, image_url')
      .eq('collection_address', item.collection_address.toLowerCase())
      .eq('token_id', parseInt(item.token_id, 10))
      .maybeSingle();

    if (!meta?.image_url || meta.image_url.trim() === '') {
      emptyImages.push({
        ...item,
        name: meta?.name || 'Unknown',
        image_url: meta?.image_url || null
      });
    } else {
      withImages.push({
        ...item,
        name: meta?.name,
        image_url: meta?.image_url
      });
    }
  }

  console.log(`✅ With images: ${withImages.length}`);
  console.log(`❌ Empty/missing images: ${emptyImages.length}\n`);

  if (emptyImages.length > 0) {
    console.log('=== NFTs with EMPTY images (will be filtered out) ===\n');
    emptyImages.forEach((nft, i) => {
      console.log(`${i + 1}. ${nft.name}`);
      console.log(`   Collection: ${nft.collection_address}`);
      console.log(`   Token: ${nft.token_id}`);
      console.log(`   Price: ${(Number(nft.price) / 1e18).toFixed(4)} G`);
      console.log(`   Image URL: "${nft.image_url || 'NULL'}"`);
      console.log('');
    });
  }

  // Now check what images SHOULD be - try to fetch from original source
  console.log('\n=== Attempting to determine correct image URLs ===\n');
  
  // Fuglys collection address
  const fuglysCollections = ['0x34018c5538c148166d106fd702526cd255081480'];
  
  for (const nft of emptyImages) {
    if (fuglysCollections.includes(nft.collection_address.toLowerCase())) {
      // Fuglys image pattern
      const expectedUrl = `https://ipfs.fuglys.art/images/${nft.token_id}.png`;
      console.log(`${nft.name}:`);
      console.log(`  Should be: ${expectedUrl}`);
      console.log(`  Current DB: "${nft.image_url || 'NULL'}"`);
      console.log('');
    }
  }

  return { emptyImages, withImages };
}

findMissingImages().catch(console.error);
