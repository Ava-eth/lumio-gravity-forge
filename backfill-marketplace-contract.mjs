import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌ Missing Supabase credentials in .env');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false }
});

const V1_MARKETPLACE = '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473';
const V2_MARKETPLACE = '0x7626b51d7dc02d4ffe15336fcf26bacea2ff6140';

async function backfillMarketplaceContract() {
  console.log('🔍 Finding marketplace_items with NULL marketplace_contract...\n');
  
  // Get all active listings with NULL marketplace_contract
  const { data: nullItems, error: fetchError } = await supabase
    .from('marketplace_items')
    .select('contract_address, token_id')
    .eq('is_active', true)
    .is('marketplace_contract', null);

  if (fetchError) {
    console.error('❌ Error fetching items:', fetchError);
    return;
  }

  console.log(`Found ${nullItems?.length || 0} items with NULL marketplace_contract\n`);

  if (!nullItems || nullItems.length === 0) {
    console.log('✅ No items to backfill');
    return;
  }

  let updated = 0;
  let failed = 0;

  for (const item of nullItems) {
    // Get NFT metadata to find marketplace_contract or owner_address
    const { data: nftMeta, error: metaError } = await supabase
      .from('nft_metadata')
      .select('marketplace_contract, owner_address')
      .eq('collection_address', item.contract_address.toLowerCase())
      .eq('token_id', item.token_id)
      .single();

    if (metaError || !nftMeta) {
      console.log(`⚠️  No metadata for ${item.contract_address}/${item.token_id}`);
      failed++;
      continue;
    }

    // Determine marketplace contract
    let mpContract = null;
    if (nftMeta.marketplace_contract) {
      mpContract = nftMeta.marketplace_contract;
    } else if (nftMeta.owner_address?.toLowerCase() === V1_MARKETPLACE) {
      mpContract = V1_MARKETPLACE;
    } else if (nftMeta.owner_address?.toLowerCase() === V2_MARKETPLACE) {
      mpContract = V2_MARKETPLACE;
    }

    if (!mpContract) {
      console.log(`⚠️  Cannot determine marketplace for ${item.contract_address}/${item.token_id} (owner: ${nftMeta.owner_address})`);
      failed++;
      continue;
    }

    // Update marketplace_items
    const { error: updateError } = await supabase
      .from('marketplace_items')
      .update({ marketplace_contract: mpContract })
      .eq('contract_address', item.contract_address.toLowerCase())
      .eq('token_id', item.token_id);

    if (updateError) {
      console.log(`❌ Failed to update ${item.contract_address}/${item.token_id}:`, updateError.message);
      failed++;
    } else {
      console.log(`✅ ${item.contract_address}/${item.token_id} → ${mpContract}`);
      updated++;
    }
  }

  console.log(`\n📊 Summary:`);
  console.log(`   Updated: ${updated}`);
  console.log(`   Failed:  ${failed}`);
  console.log(`   Total:   ${nullItems.length}`);
}

backfillMarketplaceContract().catch(console.error);
