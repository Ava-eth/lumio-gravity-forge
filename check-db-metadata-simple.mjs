import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDQ1NzE3MDAsImV4cCI6MjA2MDE0NzcwMH0.LPPkGKiPmPKbNEhpDmYdVqmaUe2q9sht6C91RXf3jZQ'
);

console.log('🔍 Checking database tables directly...\n');

async function checkDatabase() {
  // 1. external_marketplace_items - ALL rows
  console.log('=== external_marketplace_items ===');
  const { data: ext, count: extCount } = await supabase
    .from('external_marketplace_items')
    .select('id, collection_address, token_id, is_active, price, marketplace_name', { count: 'exact' });

  console.log(`Total: ${extCount || 0}`);
  if (ext?.length > 0) {
    const active = ext.filter(e => e.is_active).length;
    console.log(`Active: ${active}, Inactive: ${ext.length - active}`);
    console.log('\nFirst 3 active listings:');
    ext.filter(e => e.is_active).slice(0, 3).forEach(e => {
      console.log(`  ${e.collection_address}/${e.token_id} - ${(Number(e.price)/1e18).toFixed(4)} G`);
    });
  }

  // 2. nft_metadata - total count and image status
  console.log('\n=== nft_metadata ===');
  const { count: totalMeta } = await supabase
    .from('nft_metadata')
    .select('*', { count: 'exact', head: true });
  
  const { count: withImg } = await supabase
    .from('nft_metadata')
    .select('*', { count: 'exact', head: true })
    .not('image_url', 'is', null)
    .neq('image_url', '');

  const { count: noImg } = await supabase
    .from('nft_metadata')
    .select('*', { count: 'exact', head: true })
    .or('image_url.is.null,image_url.eq.');

  console.log(`Total NFTs: ${totalMeta || 0}`);
  console.log(`With images: ${withImg || 0}`);
  console.log(`Without images: ${noImg || 0}`);

  // Sample NFTs without images
  if (noImg > 0) {
    const { data: samples } = await supabase
      .from('nft_metadata')
      .select('collection_address, token_id, name')
      .or('image_url.is.null,image_url.eq.')
      .limit(5);
    
    console.log('\nExamples without images:');
    samples.forEach(s => console.log(`  ${s.collection_address}/${s.token_id}: ${s.name || 'Unnamed'}`));
  }

  // 3. Check if external listings have metadata
  if (ext?.length > 0) {
    console.log('\n=== Cross-check: External listings vs nft_metadata ===');
    
    const activeExt = ext.filter(e => e.is_active);
    let inMeta = 0;
    let notInMeta = 0;
    let inMetaNoImg = 0;
    
    for (const listing of activeExt.slice(0, 20)) { // Check first 20
      const { data: meta } = await supabase
        .from('nft_metadata')
        .select('image_url')
        .eq('collection_address', listing.collection_address.toLowerCase())
        .eq('token_id', parseInt(listing.token_id, 10))
        .maybeSingle();
      
      if (meta) {
        inMeta++;
        if (!meta.image_url) inMetaNoImg++;
      } else {
        notInMeta++;
        console.log(`  ❌ Missing metadata: ${listing.collection_address}/${listing.token_id}`);
      }
    }
    
    console.log(`\nChecked ${Math.min(20, activeExt.length)} active external listings:`);
    console.log(`  In nft_metadata: ${inMeta}`);
    console.log(`  In nft_metadata but no image: ${inMetaNoImg}`);
    console.log(`  NOT in nft_metadata: ${notInMeta}`);
  }

  console.log('\n✅ Check complete');
}

checkDatabase().catch(console.error);
