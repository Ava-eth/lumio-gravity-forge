// Diagnostic script to check stale marketplace listings
// Run with: node check-stale-listings.mjs
//
// This script:
// 1. Queries all "active" listings from the database
// 2. Verifies them against blockchain state
// 3. Reports which listings are stale (sold but still marked active)

import { createClient } from '@supabase/supabase-js';
import { createPublicClient, http, parseAbi, formatEther } from 'viem';

// === CONFIGURATION ===
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://yrxnxzkofkoeumtaxrcw.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY;

const MARKETPLACE_V1_ADDRESS = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473';
const MARKETPLACE_V2_ADDRESS = '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140';
const OPEN_MARKET_ADDRESS = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184';
const GRAVITY_RPC = 'https://rpc.gravity.xyz';

// === SETUP ===
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const publicClient = createPublicClient({
  transport: http(GRAVITY_RPC),
});

const LUMIO_MARKETPLACE_ABI = parseAbi([
  'function listings(address collection, uint256 tokenId) view returns (address collection, uint256 tokenId, address seller, uint256 price, bool active, bool isPrivate, address allowedBuyer)',
]);

const ERC721_ABI = parseAbi([
  'function ownerOf(uint256 tokenId) view returns (address)',
]);

// === MAIN ===
async function main() {
  console.log('🔍 Checking for stale marketplace listings...\n');
  
  let totalStale = 0;
  let totalChecked = 0;

  // ========================================
  // CHECK 1: marketplace_items table
  // ========================================
  console.log('━'.repeat(60));
  console.log('📦 Checking marketplace_items table (Lumio Factory NFTs)');
  console.log('━'.repeat(60));

  const { data: marketplaceItems, error: miError } = await supabase
    .from('marketplace_items')
    .select('id, contract_address, token_id, seller_wallet_address, price, listing_type, created_at')
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(100);

  if (miError) {
    console.error('Error fetching marketplace_items:', miError.message);
  } else {
    console.log(`Found ${marketplaceItems?.length || 0} active listings\n`);
    
    const staleItems = [];
    
    for (const item of marketplaceItems || []) {
      totalChecked++;
      const collection = item.contract_address;
      const tokenId = BigInt(item.token_id);
      
      try {
        // Check V2 first, then V1
        let isActiveOnChain = false;
        
        try {
          const v2Listing = await publicClient.readContract({
            address: MARKETPLACE_V2_ADDRESS,
            abi: LUMIO_MARKETPLACE_ABI,
            functionName: 'listings',
            args: [collection, tokenId],
          });
          if (v2Listing && v2Listing[4] === true) {
            isActiveOnChain = true;
          }
        } catch (e) {}
        
        if (!isActiveOnChain) {
          try {
            const v1Listing = await publicClient.readContract({
              address: MARKETPLACE_V1_ADDRESS,
              abi: LUMIO_MARKETPLACE_ABI,
              functionName: 'listings',
              args: [collection, tokenId],
            });
            if (v1Listing && v1Listing[4] === true) {
              isActiveOnChain = true;
            }
          } catch (e) {}
        }

        if (!isActiveOnChain) {
          // Get actual owner
          let actualOwner = 'unknown';
          try {
            actualOwner = await publicClient.readContract({
              address: collection,
              abi: ERC721_ABI,
              functionName: 'ownerOf',
              args: [tokenId],
            });
          } catch (e) {}
          
          staleItems.push({
            collection,
            token_id: item.token_id,
            price: item.price,
            seller: item.seller_wallet_address,
            actual_owner: actualOwner,
          });
          totalStale++;
        }
      } catch (error) {
        console.error(`  Error checking ${collection}/${item.token_id}:`, error.message);
      }
    }

    if (staleItems.length > 0) {
      console.log(`❌ Found ${staleItems.length} STALE listings:\n`);
      for (const item of staleItems) {
        console.log(`  Collection: ${item.collection}`);
        console.log(`  Token ID:   ${item.token_id}`);
        console.log(`  Price:      ${item.price} G`);
        console.log(`  Seller:     ${item.seller}`);
        console.log(`  Now owned:  ${typeof item.actual_owner === 'string' ? item.actual_owner.slice(0, 20) + '...' : item.actual_owner}`);
        console.log('');
      }
    } else {
      console.log('✅ No stale listings found in marketplace_items\n');
    }
  }

  // ========================================
  // CHECK 2: nft_metadata with is_listed = true
  // ========================================
  console.log('━'.repeat(60));
  console.log('📦 Checking nft_metadata table (is_listed = true)');
  console.log('━'.repeat(60));

  const { data: listedNFTs, error: nftError } = await supabase
    .from('nft_metadata')
    .select('id, collection_address, token_id, owner_address, marketplace_contract, price')
    .eq('is_listed', true)
    .limit(100);

  if (nftError) {
    console.error('Error fetching nft_metadata:', nftError.message);
  } else {
    console.log(`Found ${listedNFTs?.length || 0} NFTs marked as listed\n`);
    
    const staleNFTs = [];
    
    for (const nft of listedNFTs || []) {
      totalChecked++;
      const collection = nft.collection_address;
      const tokenId = BigInt(nft.token_id);
      
      try {
        let isActiveOnChain = false;
        
        // Check marketplace contracts
        try {
          const v2Listing = await publicClient.readContract({
            address: MARKETPLACE_V2_ADDRESS,
            abi: LUMIO_MARKETPLACE_ABI,
            functionName: 'listings',
            args: [collection, tokenId],
          });
          if (v2Listing && v2Listing[4] === true) {
            isActiveOnChain = true;
          }
        } catch (e) {}
        
        if (!isActiveOnChain) {
          try {
            const v1Listing = await publicClient.readContract({
              address: MARKETPLACE_V1_ADDRESS,
              abi: LUMIO_MARKETPLACE_ABI,
              functionName: 'listings',
              args: [collection, tokenId],
            });
            if (v1Listing && v1Listing[4] === true) {
              isActiveOnChain = true;
            }
          } catch (e) {}
        }

        if (!isActiveOnChain) {
          let actualOwner = 'unknown';
          try {
            actualOwner = await publicClient.readContract({
              address: collection,
              abi: ERC721_ABI,
              functionName: 'ownerOf',
              args: [tokenId],
            });
          } catch (e) {}
          
          staleNFTs.push({
            collection,
            token_id: nft.token_id,
            price: nft.price,
            db_owner: nft.owner_address,
            actual_owner: actualOwner,
          });
          totalStale++;
        }
      } catch (error) {
        console.error(`  Error checking ${collection}/${nft.token_id}:`, error.message);
      }
    }

    if (staleNFTs.length > 0) {
      console.log(`❌ Found ${staleNFTs.length} STALE nft_metadata entries:\n`);
      for (const item of staleNFTs) {
        console.log(`  Collection:  ${item.collection}`);
        console.log(`  Token ID:    ${item.token_id}`);
        console.log(`  Price:       ${item.price} G`);
        console.log(`  DB Owner:    ${item.db_owner?.slice(0, 20)}...`);
        console.log(`  Real Owner:  ${typeof item.actual_owner === 'string' ? item.actual_owner.slice(0, 20) + '...' : item.actual_owner}`);
        console.log('');
      }
    } else {
      console.log('✅ No stale listings found in nft_metadata\n');
    }
  }

  // ========================================
  // CHECK 3: external_marketplace_items
  // ========================================
  console.log('━'.repeat(60));
  console.log('📦 Checking external_marketplace_items table (OpenMarket)');
  console.log('━'.repeat(60));

  const { data: externalItems, error: extError } = await supabase
    .from('external_marketplace_items')
    .select('id, collection_address, token_id, seller_address, price, list_id')
    .eq('is_active', true)
    .limit(100);

  if (extError) {
    console.error('Error fetching external_marketplace_items:', extError.message);
  } else {
    console.log(`Found ${externalItems?.length || 0} active external listings\n`);
    
    const staleExternal = [];
    
    for (const item of externalItems || []) {
      totalChecked++;
      const collection = item.collection_address;
      const tokenId = BigInt(item.token_id);
      
      try {
        // For OpenMarket, check if NFT is still held by the marketplace contract
        let actualOwner = 'unknown';
        try {
          actualOwner = await publicClient.readContract({
            address: collection,
            abi: ERC721_ABI,
            functionName: 'ownerOf',
            args: [tokenId],
          });
        } catch (e) {}
        
        // If owner is not OpenMarket, listing is stale
        if (typeof actualOwner === 'string' && 
            actualOwner.toLowerCase() !== OPEN_MARKET_ADDRESS.toLowerCase()) {
          staleExternal.push({
            collection,
            token_id: item.token_id,
            price: item.price,
            list_id: item.list_id,
            seller: item.seller_address,
            actual_owner: actualOwner,
          });
          totalStale++;
        }
      } catch (error) {
        console.error(`  Error checking ${collection}/${item.token_id}:`, error.message);
      }
    }

    if (staleExternal.length > 0) {
      console.log(`❌ Found ${staleExternal.length} STALE external listings:\n`);
      for (const item of staleExternal) {
        console.log(`  Collection: ${item.collection}`);
        console.log(`  Token ID:   ${item.token_id}`);
        console.log(`  List ID:    ${item.list_id}`);
        console.log(`  Price:      ${item.price}`);
        console.log(`  Real Owner: ${item.actual_owner.slice(0, 20)}...`);
        console.log('');
      }
    } else {
      console.log('✅ No stale listings found in external_marketplace_items\n');
    }
  }

  // ========================================
  // SUMMARY
  // ========================================
  console.log('━'.repeat(60));
  console.log('📊 SUMMARY');
  console.log('━'.repeat(60));
  console.log(`Total items checked: ${totalChecked}`);
  console.log(`Total stale items:   ${totalStale}`);
  
  if (totalStale > 0) {
    console.log(`\n⚠️  Run the cleanup edge function to fix these:`);
    console.log(`   npx supabase functions invoke cleanup-stale-listings`);
    console.log(`\n   Or deploy and schedule it to run periodically:`);
    console.log(`   npx supabase functions deploy cleanup-stale-listings`);
  } else {
    console.log(`\n✅ All listings are valid!`);
  }
}

main().catch(console.error);
