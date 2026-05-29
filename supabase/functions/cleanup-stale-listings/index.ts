// Supabase Edge Function: Clean up stale marketplace listings
// This function verifies all "active" listings against blockchain state
// and deactivates any that are no longer valid (sold, delisted, etc.)
//
// Run this:
// 1. Once as a cleanup to fix existing stale data
// 2. Periodically (every 10-30 mins) as a safety net for missed events

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { createPublicClient, http, parseAbi } from 'npm:viem@2.21.55';

// Contract addresses
const MARKETPLACE_V1_ADDRESS = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473';
const MARKETPLACE_V2_ADDRESS = '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140';
const OPEN_MARKET_ADDRESS = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184';
const GRAVITY_RPC = 'https://rpc.gravity.xyz';

// Monad chain (id 143)
const MONAD_MARKETPLACE_ADDRESS = '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc';
const MONAD_OPEN_MARKET_ADDRESS = '0x8411e3218a175A75C0Ad1E142fF691d306f10821';
const MONAD_RPC = 'https://rpc.ankr.com/monad_mainnet/ab7f0177d213b9ffd6ef2613887d334bdd13c1fe64136feeac65857ae3a8cee9';

// Batch size to avoid timeout
const BATCH_SIZE = 50;

// Initialize clients
const supabaseClient = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
);

const publicClient = createPublicClient({
  transport: http(GRAVITY_RPC),
});

const monadClient = createPublicClient({
  transport: http(MONAD_RPC),
});

// ABI for reading listing state
const LUMIO_MARKETPLACE_ABI = parseAbi([
  'function listings(address collection, uint256 tokenId) view returns (address collection, uint256 tokenId, address seller, uint256 price, bool active, bool isPrivate, address allowedBuyer)',
]);

// ERC721 ABI for checking owner
const ERC721_ABI = parseAbi([
  'function ownerOf(uint256 tokenId) view returns (address)',
]);

interface CleanupStats {
  marketplace_items: {
    checked: number;
    cleaned: number;
    errors: number;
  };
  nft_metadata: {
    checked: number;
    cleaned: number;
    errors: number;
  };
  external_marketplace: {
    checked: number;
    cleaned: number;
    errors: number;
  };
  monad_marketplace: {
    checked: number;
    cleaned: number;
    errors: number;
  };
}

Deno.serve(async (req) => {
  const stats: CleanupStats = {
    marketplace_items: { checked: 0, cleaned: 0, errors: 0 },
    nft_metadata: { checked: 0, cleaned: 0, errors: 0 },
    external_marketplace: { checked: 0, cleaned: 0, errors: 0 },
    monad_marketplace: { checked: 0, cleaned: 0, errors: 0 },
  };

  const cleanedItems: Array<{
    table: string;
    collection: string;
    token_id: string;
    reason: string;
  }> = [];

  try {
    console.log('🧹 Starting stale listings cleanup...');

    // ========================================
    // STEP 1: Clean up marketplace_items (Lumio Factory collections)
    // ========================================
    console.log('\n📦 Step 1: Checking marketplace_items table...');
    
    const { data: activeMarketplaceItems, error: miError } = await supabaseClient
      .from('marketplace_items')
      .select('id, contract_address, token_id, seller_wallet_address, price, listing_type, chain_id')
      .eq('is_active', true)
      .or('chain_id.is.null,chain_id.eq.1625') // Only verify Gravity listings; Monad/Base use their own RPCs
      .limit(500);

    if (miError) {
      console.error('Error fetching marketplace_items:', miError);
    } else if (activeMarketplaceItems && activeMarketplaceItems.length > 0) {
      console.log(`  Found ${activeMarketplaceItems.length} active marketplace items to verify`);

      for (let i = 0; i < activeMarketplaceItems.length; i += BATCH_SIZE) {
        const batch = activeMarketplaceItems.slice(i, i + BATCH_SIZE);
        
        await Promise.all(batch.map(async (item) => {
          stats.marketplace_items.checked++;
          
          try {
            const collection = item.contract_address;
            const tokenId = BigInt(item.token_id);

            // Check V2 marketplace first (most common)
            let isActiveOnChain = false;
            let checkError = null;

            try {
              const v2Listing = await publicClient.readContract({
                address: MARKETPLACE_V2_ADDRESS as `0x${string}`,
                abi: LUMIO_MARKETPLACE_ABI,
                functionName: 'listings',
                args: [collection as `0x${string}`, tokenId],
              });
              
              // v2Listing[4] is the 'active' boolean
              if (v2Listing && v2Listing[4] === true) {
                isActiveOnChain = true;
              }
            } catch (e) {
              checkError = e;
            }

            // If not active on V2, check V1
            if (!isActiveOnChain) {
              try {
                const v1Listing = await publicClient.readContract({
                  address: MARKETPLACE_V1_ADDRESS as `0x${string}`,
                  abi: LUMIO_MARKETPLACE_ABI,
                  functionName: 'listings',
                  args: [collection as `0x${string}`, tokenId],
                });
                
                if (v1Listing && v1Listing[4] === true) {
                  isActiveOnChain = true;
                }
              } catch (e) {
                // If both fail, likely not listed
              }
            }

            // If not active on chain, clean it up
            if (!isActiveOnChain) {
              console.log(`  ❌ Stale listing found: ${collection}/${item.token_id}`);
              
              // Get the actual owner from the NFT contract
              let actualOwner = null;
              try {
                actualOwner = await publicClient.readContract({
                  address: collection as `0x${string}`,
                  abi: ERC721_ABI,
                  functionName: 'ownerOf',
                  args: [tokenId],
                }) as string;
              } catch (e) {
                console.log(`    Could not get actual owner: ${e}`);
              }

              // Update marketplace_items
              const { error: updateError } = await supabaseClient
                .from('marketplace_items')
                .update({
                  is_active: false,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', item.id);

              if (updateError) {
                console.error(`    Error updating marketplace_items:`, updateError);
                stats.marketplace_items.errors++;
              } else {
                stats.marketplace_items.cleaned++;
                cleanedItems.push({
                  table: 'marketplace_items',
                  collection,
                  token_id: item.token_id.toString(),
                  reason: 'Not active on-chain (V1 or V2)',
                });

                // Also update nft_metadata if we know the actual owner
                if (actualOwner) {
                  await supabaseClient
                    .from('nft_metadata')
                    .update({
                      is_listed: false,
                      price: null,
                      owner_address: actualOwner.toLowerCase(),
                      seller_address: null,
                      marketplace_contract: null,
                      updated_at: new Date().toISOString(),
                    })
                    .eq('collection_address', collection.toLowerCase())
                    .eq('token_id', Number(item.token_id));
                }
              }
            }
          } catch (error) {
            console.error(`  Error checking item ${item.contract_address}/${item.token_id}:`, error);
            stats.marketplace_items.errors++;
          }
        }));

        // Small delay between batches to avoid rate limiting
        if (i + BATCH_SIZE < activeMarketplaceItems.length) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }
    }

    // ========================================
    // STEP 2: Clean up nft_metadata with is_listed = true
    // ========================================
    console.log('\n📦 Step 2: Checking nft_metadata table...');
    
    // Restrict to Gravity-chain collections so Monad/Base listings aren't wrongly invalidated against the Gravity RPC
    const { data: nonGravityCollections } = await supabaseClient
      .from('marketplace_collections')
      .select('collection_address')
      .not('chain_id', 'is', null)
      .neq('chain_id', 1625);
    const nonGravityAddrSet = new Set((nonGravityCollections || []).map((c: any) => c.collection_address.toLowerCase()));

    const { data: listedNFTsRaw, error: nftError } = await supabaseClient
      .from('nft_metadata')
      .select('id, collection_address, token_id, owner_address, marketplace_contract')
      .eq('is_listed', true)
      .limit(500);
    const listedNFTs = (listedNFTsRaw || []).filter((n: any) => !nonGravityAddrSet.has(n.collection_address.toLowerCase()));

    if (nftError) {
      console.error('Error fetching nft_metadata:', nftError);
    } else if (listedNFTs && listedNFTs.length > 0) {
      console.log(`  Found ${listedNFTs.length} NFTs marked as listed to verify`);

      for (let i = 0; i < listedNFTs.length; i += BATCH_SIZE) {
        const batch = listedNFTs.slice(i, i + BATCH_SIZE);
        
        await Promise.all(batch.map(async (nft) => {
          stats.nft_metadata.checked++;
          
          try {
            const collection = nft.collection_address;
            const tokenId = BigInt(nft.token_id);

            // Determine which marketplace to check based on owner_address
            const isV1Listing = nft.owner_address?.toLowerCase() === MARKETPLACE_V1_ADDRESS.toLowerCase() ||
                                nft.marketplace_contract?.toLowerCase() === MARKETPLACE_V1_ADDRESS.toLowerCase();
            const isV2Listing = nft.owner_address?.toLowerCase() === MARKETPLACE_V2_ADDRESS.toLowerCase() ||
                                nft.marketplace_contract?.toLowerCase() === MARKETPLACE_V2_ADDRESS.toLowerCase();

            let isActiveOnChain = false;

            // Check the appropriate marketplace
            if (isV2Listing) {
              try {
                const listing = await publicClient.readContract({
                  address: MARKETPLACE_V2_ADDRESS as `0x${string}`,
                  abi: LUMIO_MARKETPLACE_ABI,
                  functionName: 'listings',
                  args: [collection as `0x${string}`, tokenId],
                });
                isActiveOnChain = listing && listing[4] === true;
              } catch (e) {
                // Not listed
              }
            } else if (isV1Listing) {
              try {
                const listing = await publicClient.readContract({
                  address: MARKETPLACE_V1_ADDRESS as `0x${string}`,
                  abi: LUMIO_MARKETPLACE_ABI,
                  functionName: 'listings',
                  args: [collection as `0x${string}`, tokenId],
                });
                isActiveOnChain = listing && listing[4] === true;
              } catch (e) {
                // Not listed
              }
            } else {
              // Check both if marketplace isn't specified
              try {
                const v2Listing = await publicClient.readContract({
                  address: MARKETPLACE_V2_ADDRESS as `0x${string}`,
                  abi: LUMIO_MARKETPLACE_ABI,
                  functionName: 'listings',
                  args: [collection as `0x${string}`, tokenId],
                });
                if (v2Listing && v2Listing[4] === true) {
                  isActiveOnChain = true;
                }
              } catch (e) {}

              if (!isActiveOnChain) {
                try {
                  const v1Listing = await publicClient.readContract({
                    address: MARKETPLACE_V1_ADDRESS as `0x${string}`,
                    abi: LUMIO_MARKETPLACE_ABI,
                    functionName: 'listings',
                    args: [collection as `0x${string}`, tokenId],
                  });
                  if (v1Listing && v1Listing[4] === true) {
                    isActiveOnChain = true;
                  }
                } catch (e) {}
              }
            }

            // If not active on chain, clean it up
            if (!isActiveOnChain) {
              console.log(`  ❌ Stale nft_metadata listing: ${collection}/${nft.token_id}`);
              
              // Get actual owner
              let actualOwner = null;
              try {
                actualOwner = await publicClient.readContract({
                  address: collection as `0x${string}`,
                  abi: ERC721_ABI,
                  functionName: 'ownerOf',
                  args: [tokenId],
                }) as string;
              } catch (e) {
                console.log(`    Could not get actual owner`);
              }

              // Update nft_metadata
              const { error: updateError } = await supabaseClient
                .from('nft_metadata')
                .update({
                  is_listed: false,
                  price: null,
                  owner_address: actualOwner ? actualOwner.toLowerCase() : nft.owner_address,
                  seller_address: null,
                  marketplace_contract: null,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', nft.id);

              if (updateError) {
                console.error(`    Error updating nft_metadata:`, updateError);
                stats.nft_metadata.errors++;
              } else {
                stats.nft_metadata.cleaned++;
                cleanedItems.push({
                  table: 'nft_metadata',
                  collection,
                  token_id: nft.token_id.toString(),
                  reason: actualOwner 
                    ? `Now owned by ${actualOwner.slice(0, 10)}...` 
                    : 'Not active on-chain',
                });
              }
            }
          } catch (error) {
            console.error(`  Error checking NFT ${nft.collection_address}/${nft.token_id}:`, error);
            stats.nft_metadata.errors++;
          }
        }));

        if (i + BATCH_SIZE < listedNFTs.length) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }
    }

    // ========================================
    // STEP 3: Clean up external_marketplace_items (OpenMarket)
    // ========================================
    console.log('\n📦 Step 3: Checking external_marketplace_items table...');
    
    const { data: externalItems, error: extError } = await supabaseClient
      .from('external_marketplace_items')
      .select('id, collection_address, token_id, list_id, seller_address')
      .eq('is_active', true)
      .limit(500);

    if (extError) {
      console.error('Error fetching external_marketplace_items:', extError);
    } else if (externalItems && externalItems.length > 0) {
      console.log(`  Found ${externalItems.length} external marketplace items to verify`);

      // For OpenMarket, we check who owns the NFT
      // If it's not the marketplace contract, the listing is stale
      for (let i = 0; i < externalItems.length; i += BATCH_SIZE) {
        const batch = externalItems.slice(i, i + BATCH_SIZE);
        
        await Promise.all(batch.map(async (item) => {
          stats.external_marketplace.checked++;
          
          try {
            const collection = item.collection_address;
            const tokenId = BigInt(item.token_id);

            // Check actual owner of the NFT
            let actualOwner = null;
            try {
              actualOwner = await publicClient.readContract({
                address: collection as `0x${string}`,
                abi: ERC721_ABI,
                functionName: 'ownerOf',
                args: [tokenId],
              }) as string;
            } catch (e) {
              console.error(`  Could not get owner for ${collection}/${item.token_id}:`, e);
              stats.external_marketplace.errors++;
              return;
            }

            // If owner is not the OpenMarket contract, listing is stale
            // (OpenMarket holds NFTs in escrow during listing)
            const isStale = actualOwner.toLowerCase() !== OPEN_MARKET_ADDRESS.toLowerCase();

            if (isStale) {
              console.log(`  ❌ Stale external listing: ${collection}/${item.token_id} (owner: ${actualOwner.slice(0, 10)}...)`);

              const { error: updateError } = await supabaseClient
                .from('external_marketplace_items')
                .update({
                  is_active: false,
                  listing_status: 'unknown_removed',
                  updated_at: new Date().toISOString(),
                })
                .eq('id', item.id);

              if (updateError) {
                console.error(`    Error updating external_marketplace_items:`, updateError);
                stats.external_marketplace.errors++;
              } else {
                stats.external_marketplace.cleaned++;
                cleanedItems.push({
                  table: 'external_marketplace_items',
                  collection,
                  token_id: item.token_id.toString(),
                  reason: `NFT not in escrow (owner: ${actualOwner.slice(0, 10)}...)`,
                });
              }
            }
          } catch (error) {
            console.error(`  Error checking external item ${item.collection_address}/${item.token_id}:`, error);
            stats.external_marketplace.errors++;
          }
        }));

        if (i + BATCH_SIZE < externalItems.length) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }
    }

    // ========================================
    // STEP 4: Clean up Monad marketplace_items (chain_id = 143)
    // Uses Monad RPC + Monad marketplace contract
    // ========================================
    console.log('\n📦 Step 4: Checking Monad marketplace_items...');

    const { data: monadItems, error: monadErr } = await supabaseClient
      .from('marketplace_items')
      .select('id, contract_address, token_id, seller_wallet_address')
      .eq('is_active', true)
      .eq('chain_id', 143)
      .limit(500);

    if (monadErr) {
      console.error('Error fetching Monad marketplace_items:', monadErr);
    } else if (monadItems && monadItems.length > 0) {
      console.log(`  Found ${monadItems.length} active Monad listings to verify`);

      for (let i = 0; i < monadItems.length; i += BATCH_SIZE) {
        const batch = monadItems.slice(i, i + BATCH_SIZE);

        await Promise.all(batch.map(async (item) => {
          stats.monad_marketplace.checked++;
          try {
            const collection = item.contract_address;
            const tokenId = BigInt(item.token_id);

            let isActiveOnChain = false;
            try {
              const listing = await monadClient.readContract({
                address: MONAD_MARKETPLACE_ADDRESS as `0x${string}`,
                abi: LUMIO_MARKETPLACE_ABI,
                functionName: 'listings',
                args: [collection as `0x${string}`, tokenId],
              });
              if (listing && listing[4] === true) {
                isActiveOnChain = true;
              }
            } catch (_e) {
              // Treat read failure as not-listed but only after a second attempt
              try {
                const listing = await monadClient.readContract({
                  address: MONAD_MARKETPLACE_ADDRESS as `0x${string}`,
                  abi: LUMIO_MARKETPLACE_ABI,
                  functionName: 'listings',
                  args: [collection as `0x${string}`, tokenId],
                });
                if (listing && listing[4] === true) isActiveOnChain = true;
              } catch (_e2) {
                // give up — mark as not active
              }
            }

            if (!isActiveOnChain) {
              console.log(`  ❌ Stale Monad listing: ${collection}/${item.token_id}`);

              let actualOwner: string | null = null;
              try {
                actualOwner = await monadClient.readContract({
                  address: collection as `0x${string}`,
                  abi: ERC721_ABI,
                  functionName: 'ownerOf',
                  args: [tokenId],
                }) as string;
              } catch (_e) {}

              const { error: updateError } = await supabaseClient
                .from('marketplace_items')
                .update({
                  is_active: false,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', item.id);

              if (updateError) {
                stats.monad_marketplace.errors++;
              } else {
                stats.monad_marketplace.cleaned++;
                cleanedItems.push({
                  table: 'marketplace_items (monad)',
                  collection,
                  token_id: item.token_id.toString(),
                  reason: 'Not active on Monad chain',
                });

                if (actualOwner) {
                  await supabaseClient
                    .from('nft_metadata')
                    .update({
                      is_listed: false,
                      price: null,
                      owner_address: actualOwner.toLowerCase(),
                      seller_address: null,
                      marketplace_contract: null,
                      updated_at: new Date().toISOString(),
                    })
                    .eq('collection_address', collection.toLowerCase())
                    .eq('token_id', Number(item.token_id));
                }
              }
            }
          } catch (error) {
            console.error(`  Error checking Monad item ${item.contract_address}/${item.token_id}:`, error);
            stats.monad_marketplace.errors++;
          }
        }));

        if (i + BATCH_SIZE < monadItems.length) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }
    }

    // ========================================
    // Summary
    // ========================================
    console.log('\n✅ Cleanup complete!');
    console.log(`  marketplace_items: ${stats.marketplace_items.cleaned}/${stats.marketplace_items.checked} cleaned`);
    console.log(`  nft_metadata: ${stats.nft_metadata.cleaned}/${stats.nft_metadata.checked} cleaned`);
    console.log(`  external_marketplace: ${stats.external_marketplace.cleaned}/${stats.external_marketplace.checked} cleaned`);
    console.log(`  monad_marketplace: ${stats.monad_marketplace.cleaned}/${stats.monad_marketplace.checked} cleaned`);

    return new Response(
      JSON.stringify({
        success: true,
        stats,
        cleaned_items: cleanedItems,
        total_cleaned: stats.marketplace_items.cleaned + stats.nft_metadata.cleaned + stats.external_marketplace.cleaned + stats.monad_marketplace.cleaned,
        total_checked: stats.marketplace_items.checked + stats.nft_metadata.checked + stats.external_marketplace.checked + stats.monad_marketplace.checked,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );


  } catch (error: unknown) {
    console.error('Cleanup error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({
        success: false,
        error: errorMessage,
        stats,
        cleaned_items: cleanedItems,
      }),
      { 
        status: 500,
        headers: { 'Content-Type': 'application/json' } 
      }
    );
  }
});
