import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDQ1NzE3MDAsImV4cCI6MjA2MDE0NzcwMH0.LPPkGKiPmPKbNEhpDmYdVqmaUe2q9sht6C91RXf3jZQ'
);

console.log('🔍 Checking what appears on homepage Explore NFT section...\n');

async function checkHomepageData() {
  // This mimics useAllMarketplaceListingsFast hook behavior
  
  // 1. External marketplace items
  console.log('=== Step 1: external_marketplace_items (external collections) ===');
  const { data: externalItems } = await supabase
    .from('external_marketplace_items')
    .select('id, collection_address, token_id, price, is_active')
    .eq('is_active', true)
    .eq('listing_type', 'fixed')
    .order('price', { ascending: true })
    .limit(50);

  console.log(`Found: ${externalItems?.length || 0} external listings`);

  // 2. Lumio factory items from nft_enriched_view
  console.log('\n=== Step 2: nft_enriched_view (Lumio factory NFTs) ===');
  const { data: lumioItems } = await supabase
    .from('nft_enriched_view')
    .select('lumio_marketplace_id, collection_address, token_id, lumio_marketplace_price, name, description, image_url')
    .eq('lumio_is_active', true)
    .not('lumio_marketplace_id', 'is', null)
    .order('lumio_marketplace_price', { ascending: true })
    .limit(50);

  console.log(`Found: ${lumioItems?.length || 0} Lumio factory listings`);
  
  if (lumioItems?.length > 0) {
    const withImages = lumioItems.filter(item => item.image_url && item.image_url.trim() !== '');
    const withoutImages = lumioItems.filter(item => !item.image_url || item.image_url.trim() === '');
    
    console.log(`  With images: ${withImages.length}`);
    console.log(`  Without images: ${withoutImages.length}`);
    
    if (withoutImages.length > 0) {
      console.log('\n  ❌ NFTs WITHOUT images:');
      withoutImages.forEach(nft => {
        console.log(`     ${nft.collection_address}/${nft.token_id}: "${nft.name || 'Unnamed'}"`);
      });
    }

    console.log('\n  Sample listings (first 5):');
    lumioItems.slice(0, 5).forEach(item => {
      const price = (Number(item.lumio_marketplace_price) / 1e18).toFixed(4);
      const hasImg = item.image_url ? '✅' : '❌';
      console.log(`    ${hasImg} ${item.collection_address?.slice(0,10)}.../${item.token_id} - ${price} G`);
      console.log(`       Name: ${item.name || 'Unnamed'}`);
      console.log(`       Image: ${item.image_url ? item.image_url.slice(0, 50) + '...' : 'NULL'}`);
    });
  }

  // 3. Check marketplace_items table (V2 listings)
  console.log('\n=== Step 3: marketplace_items (Marketplace V2) ===');
  const { data: v2Items, count: v2Count } = await supabase
    .from('marketplace_items')
    .select('*', { count: 'exact' })
    .eq('is_active', true)
    .limit(20);

  console.log(`Found: ${v2Count || 0} Marketplace V2 active listings`);

  console.log('\n\n📊 HOMEPAGE DATA SUMMARY');
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`External NFTs (TheOpenMarket): ${externalItems?.length || 0}`);
  console.log(`Lumio Factory NFTs (via enriched view): ${lumioItems?.length || 0}`);
  console.log(`Marketplace V2 items: ${v2Count || 0}`);
  console.log('═══════════════════════════════════════════════════════════\n');
}

checkHomepageData().catch(console.error);
