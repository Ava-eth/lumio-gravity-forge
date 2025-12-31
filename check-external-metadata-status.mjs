import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

console.log('🔍 Checking external listings for metadata...\n');

async function checkExternalListingsMetadata() {
  // Get active external listings
  const { data: external } = await supabase
    .from('external_marketplace_items')
    .select('id, collection_address, token_id, price, seller_address')
    .eq('is_active', true)
    .eq('listing_type', 'fixed');

  console.log(`📦 Found ${external.length} active external listings\n`);

  let inMetadata = 0;
  let notInMetadata = 0;
  let inMetadataNoImage = 0;
  let inMetadataWithImage = 0;

  console.log('Checking each listing for metadata...\n');

  for (const listing of external) {
    const { data: meta } = await supabase
      .from('nft_metadata')
      .select('name, image_url')
      .eq('collection_address', listing.collection_address.toLowerCase())
      .eq('token_id', parseInt(listing.token_id, 10))
      .maybeSingle();

    if (meta) {
      inMetadata++;
      if (meta.image_url && meta.image_url.trim() !== '') {
        inMetadataWithImage++;
      } else {
        inMetadataNoImage++;
        console.log(`❌ No image: ${listing.collection_address}/${listing.token_id}`);
        console.log(`   Name: ${meta.name || 'Unnamed'}`);
        console.log(`   Price: ${(Number(listing.price) / 1e18).toFixed(4)} G\n`);
      }
    } else {
      notInMetadata++;
      console.log(`❌ Missing metadata entirely: ${listing.collection_address}/${listing.token_id}`);
      console.log(`   Seller: ${listing.seller_address}`);
      console.log(`   Price: ${(Number(listing.price) / 1e18).toFixed(4)} G\n`);
    }
  }

  console.log('\n📊 SUMMARY');
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`Total external listings checked: ${external.length}`);
  console.log(`✅ In nft_metadata with images: ${inMetadataWithImage}`);
  console.log(`⚠️  In nft_metadata but NO image: ${inMetadataNoImage}`);
  console.log(`❌ NOT in nft_metadata at all: ${notInMetadata}`);
  console.log('═══════════════════════════════════════════════════════════\n');

  console.log(`🎯 NFTs that will appear on homepage: ${inMetadataWithImage}/${external.length}`);
  console.log(`📛 NFTs that will be FILTERED OUT: ${inMetadataNoImage + notInMetadata}/${external.length}\n`);
}

checkExternalListingsMetadata().catch(console.error);
