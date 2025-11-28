/**
 * Direct database update using the 9 listings we found on blockchain
 * No RPC calls needed - we already have all the data!
 */

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://gjnukjowxtwwznkvmwpx.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdqbnVram93eHR3d3pua3Ztd3B4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzAwMjQxNjUsImV4cCI6MjA0NTYwMDE2NX0.xA2bA-OqU_Fhq-ksxQ8RvKC3x4lBTLPBm3kfB6Wj0To';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const MARKETPLACE_ADDRESS = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473';
const COLLECTION_ADDRESS = '0x74316De712D9db0Eb8C2f247fF7689154DEF6C7b'; // The Shard Awakening Begins...

// The 9 active listings we found on blockchain
const activeListings = [
  { tokenId: '1', price: '2000', seller: '0x1E57Cf8199d36Ce05432cd487557b764693B9c8C' },
  { tokenId: '3', price: '1000', seller: '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7' },
  { tokenId: '4', price: '1000', seller: '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7' },
  { tokenId: '5', price: '1000', seller: '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7' },
  { tokenId: '6', price: '1000', seller: '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7' },
  { tokenId: '7', price: '800', seller: '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7' },
  { tokenId: '31', price: '10000', seller: '0xA02549cD0b2ED268dAB4B1D8e98Bb6F4a076262B' },
  { tokenId: '39', price: '10000', seller: '0xA82eB7116E2b3117be7Ef111fe8e71197Fda2FC7' },
  { tokenId: '43', price: '750', seller: '0x89c8882bCa9D8E9b86a2290A686E5d53f5A265bE' },
];

async function main() {
  console.log('🔄 Updating database with 9 active Lumio Marketplace listings...\n');

  // Step 1: Reset ALL nft_metadata.is_listed to false first
  console.log('📊 Step 1: Resetting all Lumio Factory NFTs to is_listed=false...');
  
  const { error: resetError } = await supabase
    .from('nft_metadata')
    .update({ 
      is_listed: false, 
      price: null 
    })
    .eq('collection_address', COLLECTION_ADDRESS.toLowerCase());

  if (resetError) {
    console.error('❌ Reset error:', resetError.message);
  } else {
    console.log('✅ Reset complete\n');
  }

  // Step 2: Update the 9 active listings one by one
  console.log('📝 Step 2: Updating 9 active listings...\n');
  
  let successCount = 0;
  let errorCount = 0;

  for (const listing of activeListings) {
    console.log(`   Token #${listing.tokenId} - ${listing.price} G by ${listing.seller}`);
    
    const { data, error } = await supabase
      .from('nft_metadata')
      .update({
        is_listed: true,
        price: listing.price,
        owner_address: MARKETPLACE_ADDRESS.toLowerCase(),
        updated_at: new Date().toISOString(),
      })
      .eq('collection_address', COLLECTION_ADDRESS.toLowerCase())
      .eq('token_id', listing.tokenId)
      .select();

    if (error) {
      console.error(`      ❌ Error: ${error.message}`);
      errorCount++;
    } else if (data && data.length > 0) {
      console.log(`      ✅ Updated! DB trigger will populate marketplace_items`);
      successCount++;
    } else {
      console.log(`      ⚠️  No matching row found - creating new entry...`);
      
      // Row doesn't exist, insert it
      const { error: insertError } = await supabase
        .from('nft_metadata')
        .insert({
          collection_address: COLLECTION_ADDRESS.toLowerCase(),
          token_id: listing.tokenId,
          is_listed: true,
          price: listing.price,
          owner_address: MARKETPLACE_ADDRESS.toLowerCase(),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });

      if (insertError) {
        console.error(`      ❌ Insert error: ${insertError.message}`);
        errorCount++;
      } else {
        console.log(`      ✅ Inserted! DB trigger will populate marketplace_items`);
        successCount++;
      }
    }
  }

  console.log(`\n📊 SYNC COMPLETE:`);
  console.log(`   ✅ Successfully updated: ${successCount}/9`);
  if (errorCount > 0) {
    console.log(`   ❌ Errors: ${errorCount}/9`);
  }
  
  console.log(`\n🔍 Verifying nft_metadata table...`);
  const { data: verifyData, error: verifyError } = await supabase
    .from('nft_metadata')
    .select('collection_address, token_id, is_listed, price, owner_address')
    .eq('collection_address', COLLECTION_ADDRESS.toLowerCase())
    .eq('is_listed', true);

  if (verifyError) {
    console.error('❌ Verification error:', verifyError.message);
  } else {
    console.log(`✅ Found ${verifyData.length} listed NFTs in nft_metadata:`);
    verifyData.forEach(nft => {
      console.log(`   Token #${nft.token_id}: ${nft.price} G`);
    });
  }

  console.log(`\n✅ Database should now be in sync with blockchain!`);
  console.log(`   The DB trigger sync_marketplace_items() will automatically populate marketplace_items table`);
  console.log(`   Event listener will keep it updated going forward`);
}

main().catch(console.error);
