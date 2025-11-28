/**
 * Direct sync of marketplace listings to Supabase from terminal
 * Bypasses PostgREST issues by using proper type conversions
 */

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

const COLLECTION_ADDRESS = '0x74316De712D9db0Eb8C2f247fF7689154DEF6C7b';
const MARKETPLACE_ADDRESS = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const activeListings = [
  { tokenId: 1, price: '2000', seller: '0x1E57Cf8199d36Ce05432cd487557b764693B9c8C' },
  { tokenId: 3, price: '1000', seller: '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7' },
  { tokenId: 4, price: '1000', seller: '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7' },
  { tokenId: 5, price: '1000', seller: '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7' },
  { tokenId: 6, price: '1000', seller: '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7' },
  { tokenId: 7, price: '800', seller: '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7' },
  { tokenId: 31, price: '10000', seller: '0xA02549cD0b2ED268dAB4B1D8e98Bb6F4a076262B' },
  { tokenId: 39, price: '10000', seller: '0xA82eB7116E2b3117be7Ef111fe8e71197Fda2FC7' },
  { tokenId: 43, price: '750', seller: '0x89c8882bCa9D8E9b86a2290A686E5d53f5A265bE' },
];

async function main() {
  console.log('🔄 Starting direct marketplace sync to Supabase...\n');

  // Step 1: Reset all Shard Awakening NFTs
  console.log('📊 Step 1: Resetting all Shard Awakening NFTs...');
  const { error: resetError } = await supabase
    .from('nft_metadata')
    .update({ is_listed: false, price: null })
    .eq('collection_address', COLLECTION_ADDRESS.toLowerCase());

  if (resetError) {
    console.error('❌ Reset error:', resetError);
    process.exit(1);
  }
  console.log('✅ Reset complete\n');

  // Step 2: Insert each active listing WITH the required owner_address
  console.log('📝 Step 2: Inserting 9 active listings...');
  let successCount = 0;

  for (const listing of activeListings) {
    console.log(`   Token #${listing.tokenId} - ${listing.price} G by ${listing.seller.slice(0, 10)}...`);

    // First, insert/update in nft_metadata
    const { error: insertError } = await supabase
      .from('nft_metadata')
      .insert({
        collection_address: COLLECTION_ADDRESS.toLowerCase(),
        token_id: listing.tokenId,
        owner_address: listing.seller.toLowerCase(), // Set as seller
        is_listed: true,
        price: listing.price,
        seller_address: listing.seller.toLowerCase(),
        updated_at: new Date().toISOString(),
      })
      .select()
      .single()
      .then(res => res)
      .catch(async (err) => {
        // If already exists, update it
        if (err.code === '23505') { // Unique violation
          return await supabase
            .from('nft_metadata')
            .update({
              owner_address: listing.seller.toLowerCase(),
              is_listed: true,
              price: listing.price,
              seller_address: listing.seller.toLowerCase(),
              updated_at: new Date().toISOString(),
            })
            .eq('collection_address', COLLECTION_ADDRESS.toLowerCase())
            .eq('token_id', listing.tokenId)
            .select()
            .single();
        }
        throw err;
      });

    if (insertError.error) {
      console.error(`      ❌ Error:`, insertError.error);
    } else {
      console.log(`      ✅ nft_metadata updated`);
      
      // Now manually insert into marketplace_items (bypassing trigger)
      const { error: marketplaceError } = await supabase
        .from('marketplace_items')
        .insert({
          token_id: listing.tokenId,
          contract_address: COLLECTION_ADDRESS.toLowerCase(),
          seller_wallet_address: listing.seller.toLowerCase(),
          price: listing.price,
          currency: 'G',
          listing_type: 'fixed_price',
          is_active: true,
        })
        .then(res => res)
        .catch(async (err) => {
          // If already exists, update it
          if (err.code === '23505') {
            return await supabase
              .from('marketplace_items')
              .update({
                seller_wallet_address: listing.seller.toLowerCase(),
                price: listing.price,
                is_active: true,
                updated_at: new Date().toISOString(),
              })
              .eq('contract_address', COLLECTION_ADDRESS.toLowerCase())
              .eq('token_id', listing.tokenId);
          }
          return { error: err };
        });

      if (marketplaceError) {
        console.error(`      ❌ Marketplace error:`, marketplaceError);
      } else {
        console.log(`      ✅ marketplace_items updated!`);
        successCount++;
      }
    }
  }

  // Step 3: Verify
  console.log('\n🔍 Step 3: Verifying...');
  const { data: verifyData, error: verifyError } = await supabase
    .from('nft_metadata')
    .select('token_id, price, is_listed')
    .eq('collection_address', COLLECTION_ADDRESS.toLowerCase())
    .eq('is_listed', true)
    .order('token_id');

  if (verifyError) {
    console.error('❌ Verify error:', verifyError);
  } else {
    console.log(`✅ Found ${verifyData.length} listed NFTs in nft_metadata:`);
    verifyData.forEach(nft => {
      console.log(`   Token #${nft.token_id}: ${nft.price} G`);
    });
  }

  const { data: marketplaceData } = await supabase
    .from('marketplace_items')
    .select('token_id, price')
    .eq('contract_address', COLLECTION_ADDRESS.toLowerCase())
    .eq('is_active', true)
    .order('token_id');

  console.log(`✅ Found ${marketplaceData?.length || 0} active listings in marketplace_items`);

  console.log('\n🎉 SYNC COMPLETE!');
  console.log(`   Successfully synced: ${successCount}/9 listings`);
}

main().catch(console.error);
