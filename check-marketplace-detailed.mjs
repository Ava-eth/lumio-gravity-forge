import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDQ1NzE3MDAsImV4cCI6MjA2MDE0NzcwMH0.LPPkGKiPmPKbNEhpDmYdVqmaUe2q9sht6C91RXf3jZQ'
);

console.log('🔍 Detailed check of marketplace_items table...\n');

async function checkMarketplace() {
  // 1. Get ALL marketplace_items without filters
  console.log('=== marketplace_items (NO FILTERS) ===');
  const { data: all, count: allCount } = await supabase
    .from('marketplace_items')
    .select('*', { count: 'exact' });

  console.log(`Total rows: ${allCount || 0}`);
  
  if (all && all.length > 0) {
    // Group by status
    const byStatus = {};
    all.forEach(item => {
      const status = item.is_active ? 'active' : 'inactive';
      byStatus[status] = (byStatus[status] || 0) + 1;
    });
    
    console.log('By status:', byStatus);
    
    console.log('\nFirst 10 items:');
    all.slice(0, 10).forEach((item, i) => {
      console.log(`\n${i + 1}. ID: ${item.id}`);
      console.log(`   Collection: ${item.contract_address}`);
      console.log(`   Token: ${item.token_id}`);
      console.log(`   Price: ${item.price ? (Number(item.price) / 1e18).toFixed(4) : 'N/A'} G`);
      console.log(`   Seller: ${item.seller_wallet_address || 'N/A'}`);
      console.log(`   Active: ${item.is_active}`);
      console.log(`   Type: ${item.listing_type || 'N/A'}`);
    });
    
    // Check if these items have metadata
    console.log('\n\n=== Checking metadata for these listings ===');
    for (const item of all.slice(0, 5)) {
      const { data: meta } = await supabase
        .from('nft_metadata')
        .select('name, image_url')
        .eq('collection_address', item.contract_address?.toLowerCase())
        .eq('token_id', parseInt(item.token_id, 10))
        .maybeSingle();
      
      const hasImg = meta?.image_url ? '✅' : '❌';
      console.log(`${hasImg} ${item.contract_address}/${item.token_id}`);
      if (meta) {
        console.log(`   Name: ${meta.name || 'Unnamed'}`);
        console.log(`   Image: ${meta.image_url ? 'YES' : 'NO'}`);
      } else {
        console.log(`   ❌ NOT in nft_metadata table`);
      }
    }
  }

  // 2. Check nfts table (the source for enriched view)
  console.log('\n\n=== nfts table ===');
  const { data: nfts, count: nftsCount } = await supabase
    .from('nfts')
    .select('*', { count: 'exact' })
    .limit(10);

  console.log(`Total rows: ${nftsCount || 0}`);
  if (nfts && nfts.length > 0) {
    console.log('\nFirst 5:');
    nfts.slice(0, 5).forEach(nft => {
      console.log(`  ${nft.collection_address}/${nft.token_id}`);
      console.log(`    Name: ${nft.name || 'N/A'}`);
      console.log(`    Image: ${nft.image_url ? 'YES' : 'NO'}`);
      console.log(`    Owner: ${nft.owner_address}`);
    });
  }

  // 3. Check the actual enriched view columns
  console.log('\n\n=== nft_enriched_view (checking structure) ===');
  const { data: viewData } = await supabase
    .from('nft_enriched_view')
    .select('*')
    .limit(5);

  console.log(`Rows returned: ${viewData?.length || 0}`);
  if (viewData && viewData.length > 0) {
    console.log('\nSample row (first one):');
    console.log(JSON.stringify(viewData[0], null, 2));
  }
}

checkMarketplace().catch(console.error);
