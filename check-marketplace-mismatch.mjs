import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = process.env.SUPABASE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjY2MjQyMjcsImV4cCI6MjA0MjIwMDIyN30.5YMHX1pHXDqEZMgfMFB-_OymQ1oZVwMQxDIXxPcQn80';
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkMismatch() {
  console.log('Checking marketplace_items vs nft_metadata...\n');

  // Get active Lumio marketplace items
  const { data: marketplaceItems, error: miError } = await supabase
    .from('marketplace_items')
    .select('id, token_id, contract_address, price, seller_wallet_address, is_active')
    .eq('is_active', true)
    .limit(20);

  if (miError) {
    console.error('Error fetching marketplace_items:', miError);
    return;
  }

  console.log(`Found ${marketplaceItems?.length || 0} active marketplace_items:\n`);

  for (const mi of marketplaceItems || []) {
    console.log(`marketplace_items: token_id=${mi.token_id}, collection=${mi.contract_address?.slice(0,10)}..., price=${mi.price}`);
    
    // Check if matching nft_metadata exists
    const { data: nftMeta, error: nftError } = await supabase
      .from('nft_metadata')
      .select('token_id, collection_address, name, image_url, owner_address')
      .eq('collection_address', mi.contract_address)
      .eq('token_id', mi.token_id)
      .single();

    if (nftError || !nftMeta) {
      console.log(`  ❌ NO MATCHING nft_metadata found!`);
    } else {
      console.log(`  ✅ nft_metadata: name="${nftMeta.name}", image=${nftMeta.image_url?.slice(0,50) || 'NONE'}`);
    }
    console.log('');
  }

  // Now check the view directly
  console.log('\n--- Checking nft_enriched_view for Lumio listings ---\n');
  
  const { data: viewData, error: viewError } = await supabase
    .from('nft_enriched_view')
    .select('*')
    .eq('lumio_is_active', true)
    .not('lumio_marketplace_id', 'is', null)
    .limit(10);

  if (viewError) {
    console.error('Error querying view:', viewError);
    return;
  }

  console.log(`View returned ${viewData?.length || 0} Lumio listings:\n`);
  
  for (const item of viewData || []) {
    console.log(`View item: token_id=${item.token_id}, collection=${item.collection_address?.slice(0,10)}...`);
    console.log(`  name="${item.name}", image=${item.image_url?.slice(0,50) || 'NONE'}`);
    console.log(`  lumio_marketplace_id=${item.lumio_marketplace_id}, lumio_price=${item.lumio_marketplace_price}`);
    console.log(`  lumio_seller=${item.lumio_seller_address?.slice(0,10)}...`);
    console.log('');
  }
}

checkMismatch().catch(console.error);
