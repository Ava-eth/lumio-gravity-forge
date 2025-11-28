/**
 * ONE-TIME SYNC: Populate nft_metadata with current Lumio Marketplace listings
 * This syncs the database with the blockchain's current state
 * After this, the event listener will keep it updated automatically
 */

import { createPublicClient, http, formatEther } from 'viem';
import { createClient } from '@supabase/supabase-js';

const RPC_URL = 'https://rpc.gravity.xyz';
const FACTORY_ADDRESS = '0xB1d1143d1b693b348c3b60936b27F4B24D68D131';
const MARKETPLACE_ADDRESS = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473';

// Supabase config
const SUPABASE_URL = 'https://gjnukjowxtwwznkvmwpx.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdqbnVram93eHR3d3pua3Ztd3B4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzAwMjQxNjUsImV4cCI6MjA0NTYwMDE2NX0.xA2bA-OqU_Fhq-ksxQ8RvKC3x4lBTLPBm3kfB6Wj0To';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const factoryABI = [
  {
    inputs: [],
    name: 'getDeployedCollections',
    outputs: [{ name: '', type: 'address[]' }],
    stateMutability: 'view',
    type: 'function',
  },
];

const collectionABI = [
  {
    inputs: [],
    name: 'tokenCounter',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    name: 'ownerOf',
    outputs: [{ name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'name',
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
];

const marketplaceABI = [
  {
    inputs: [
      { name: '', type: 'address' },
      { name: '', type: 'uint256' }
    ],
    name: 'listings',
    outputs: [
      { name: 'collection', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
      { name: 'seller', type: 'address' },
      { name: 'price', type: 'uint256' },
      { name: 'active', type: 'bool' },
      { name: 'isPrivate', type: 'bool' },
      { name: 'allowedBuyer', type: 'address' }
    ],
    stateMutability: 'view',
    type: 'function'
  }
];

const publicClient = createPublicClient({
  transport: http(RPC_URL),
});

async function main() {
  console.log('🔄 ONE-TIME SYNC: Scanning Lumio Marketplace for active listings...\n');

  // Step 1: Reset all existing Lumio Factory NFTs to is_listed=false
  console.log('📊 Step 1: Resetting all nft_metadata.is_listed to false...');
  const { error: resetError, count: resetCount } = await supabase
    .from('nft_metadata')
    .update({ 
      is_listed: false, 
      price: null,
      updated_at: new Date().toISOString()
    })
    .neq('collection_address', '0x0000000000000000000000000000000000000000'); // Update all rows

  if (resetError) {
    console.error('❌ Reset failed:', resetError);
  } else {
    console.log(`✅ Reset ${resetCount || 'all'} nft_metadata rows\n`);
  }

  // Step 2: Get all collections from factory
  const collections = await publicClient.readContract({
    address: FACTORY_ADDRESS,
    abi: factoryABI,
    functionName: 'getDeployedCollections',
  });

  console.log(`📦 Found ${collections.length} Lumio Factory collections\n`);

  let totalSynced = 0;
  let totalActive = 0;

  // Step 3: Check each collection for NFTs in marketplace escrow
  for (const collection of collections) {
    try {
      const collectionName = await publicClient.readContract({
        address: collection,
        abi: collectionABI,
        functionName: 'name',
      });

      const tokenCounter = await publicClient.readContract({
        address: collection,
        abi: collectionABI,
        functionName: 'tokenCounter',
      });

      console.log(`🖼️  ${collectionName} (${collection}) - ${tokenCounter} NFTs`);

      // Check each token
      for (let tokenId = 0n; tokenId < tokenCounter; tokenId++) {
        try {
          // Check if in marketplace escrow
          const owner = await publicClient.readContract({
            address: collection,
            abi: collectionABI,
            functionName: 'ownerOf',
            args: [tokenId],
          });

          const isInEscrow = owner.toLowerCase() === MARKETPLACE_ADDRESS.toLowerCase();

          if (isInEscrow) {
            // Get listing details
            const listing = await publicClient.readContract({
              address: MARKETPLACE_ADDRESS,
              abi: marketplaceABI,
              functionName: 'listings',
              args: [collection, tokenId],
            });

            const [, , seller, price, active] = listing;

            if (active) {
              totalActive++;
              console.log(`   ✅ Token #${tokenId} ACTIVE LISTING - ${formatEther(price)} G by ${seller}`);

              // Upsert to nft_metadata
              const { error: upsertError } = await supabase
                .from('nft_metadata')
                .upsert({
                  collection_address: collection.toLowerCase(),
                  token_id: tokenId.toString(),
                  is_listed: true,
                  price: formatEther(price),
                  owner_address: MARKETPLACE_ADDRESS.toLowerCase(),
                  updated_at: new Date().toISOString(),
                }, {
                  onConflict: 'collection_address,token_id',
                  ignoreDuplicates: false,
                });

              if (upsertError) {
                console.error(`      ❌ Upsert failed:`, upsertError);
              } else {
                totalSynced++;
                console.log(`      📝 Synced to nft_metadata (DB trigger will populate marketplace_items)`);
              }
            } else {
              console.log(`   ⚠️  Token #${tokenId} in escrow but listing NOT active`);
              
              // Update to not listed
              await supabase
                .from('nft_metadata')
                .upsert({
                  collection_address: collection.toLowerCase(),
                  token_id: tokenId.toString(),
                  is_listed: false,
                  price: null,
                  owner_address: MARKETPLACE_ADDRESS.toLowerCase(),
                  updated_at: new Date().toISOString(),
                }, {
                  onConflict: 'collection_address,token_id',
                  ignoreDuplicates: false,
                });
            }
          }
        } catch (err) {
          // Token doesn't exist or other error
        }
      }
    } catch (err) {
      console.error(`Error checking collection ${collection}:`, err.message);
    }
  }

  console.log(`\n\n📊 SYNC COMPLETE:`);
  console.log(`   Active listings found: ${totalActive}`);
  console.log(`   Synced to nft_metadata: ${totalSynced}`);
  console.log(`   Database trigger will populate marketplace_items automatically`);
  console.log(`\n✅ Event listener will now keep database in sync going forward!`);
}

main().catch(console.error);
