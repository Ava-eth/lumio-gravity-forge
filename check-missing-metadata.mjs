/**
 * Check NFT metadata status for external marketplace items
 * Find which listings are missing metadata in nft_metadata table
 */
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDQ1NzE3MDAsImV4cCI6MjA2MDE0NzcwMH0.LPPkGKiPmPKbNEhpDmYdVqmaUe2q9sht6C91RXf3jZQ'
);

async function checkMetadata() {
  console.log('🔍 Checking NFT metadata status...\n');

  // 1. Check NFTs without images in nft_metadata
  const { data: noImage, error: e1, count: noImageCount } = await supabase
    .from('nft_metadata')
    .select('collection_address, token_id, name, image_url', { count: 'exact' })
    .or('image_url.is.null,image_url.eq.');

  console.log('=== NFTs WITHOUT images in nft_metadata ===');
  console.log('Total count:', noImageCount || noImage?.length || 0);
  if (noImage?.length > 0) {
    noImage.slice(0, 10).forEach(n => 
      console.log(`  - ${n.collection_address?.slice(0,10)}... token:${n.token_id} name:"${n.name}" image:${n.image_url || 'NULL'}`)
    );
    if (noImage.length > 10) console.log(`  ... and ${noImage.length - 10} more`);
  }

  // 2. Get ALL active external marketplace items
  const { data: external, error: e2 } = await supabase
    .from('external_marketplace_items')
    .select('collection_address, token_id, marketplace_name, is_active, price, created_at')
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  console.log('\n=== ACTIVE external_marketplace_items ===');
  console.log('Total count:', external?.length || 0);

  if (external?.length > 0) {
    let hasMetadata = 0;
    let noMetadata = 0;
    let hasImage = 0;
    let noImageMeta = 0;
    const missingList = [];

    // Check which have metadata
    for (const item of external) {
      const { data: meta } = await supabase
        .from('nft_metadata')
        .select('name, image_url')
        .eq('collection_address', item.collection_address.toLowerCase())
        .eq('token_id', parseInt(item.token_id))
        .single();
      
      if (meta) {
        hasMetadata++;
        if (meta.image_url && meta.image_url.trim() !== '') {
          hasImage++;
        } else {
          noImageMeta++;
          missingList.push({ ...item, reason: 'has_row_no_image', name: meta.name });
        }
      } else {
        noMetadata++;
        missingList.push({ ...item, reason: 'no_row' });
      }
    }

    console.log(`\n📊 Metadata Status for ${external.length} active listings:`);
    console.log(`  ✅ Has metadata with image: ${hasImage}`);
    console.log(`  ⚠️  Has metadata row but NO image: ${noImageMeta}`);
    console.log(`  ❌ NO metadata row at all: ${noMetadata}`);

    if (missingList.length > 0) {
      console.log(`\n🔴 Listings MISSING proper metadata (${missingList.length}):`);
      missingList.slice(0, 20).forEach(item => {
        const price = (Number(item.price) / 1e18).toFixed(4);
        console.log(`  - ${item.collection_address} token:${item.token_id} price:${price}G reason:${item.reason}`);
      });
      if (missingList.length > 20) console.log(`  ... and ${missingList.length - 20} more`);
    }

    // Group by collection to see patterns
    const byCollection = new Map();
    for (const item of missingList) {
      const addr = item.collection_address.toLowerCase();
      if (!byCollection.has(addr)) {
        byCollection.set(addr, { total: 0, noRow: 0, noImage: 0 });
      }
      const stats = byCollection.get(addr);
      stats.total++;
      if (item.reason === 'no_row') stats.noRow++;
      else stats.noImage++;
    }

    if (byCollection.size > 0) {
      console.log(`\n📦 Missing metadata by collection:`);
      for (const [addr, stats] of byCollection.entries()) {
        console.log(`  ${addr}: ${stats.total} missing (${stats.noRow} no row, ${stats.noImage} no image)`);
      }
    }
  }

  // 3. Check what collections are in external_collections table
  const { data: extColls } = await supabase
    .from('external_collections')
    .select('collection_address, name, is_verified')
    .limit(20);

  console.log('\n=== external_collections table ===');
  console.log('Sample entries:', extColls?.length || 0);
  extColls?.slice(0, 5).forEach(c => 
    console.log(`  - ${c.collection_address?.slice(0,10)}... "${c.name}" verified:${c.is_verified}`)
  );
}

checkMetadata().catch(console.error);
