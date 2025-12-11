import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';
import { ethers } from 'https://esm.sh/ethers@6.15.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Current marketplace addresses
const MARKETPLACE_V2_ADDRESS = '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140';
const V1_MARKETPLACE = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473';
const OPEN_MARKET_ADDRESS = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184';
const RPC_URL = 'https://rpc.gravity.xyz'; // Official Gravity RPC

// Check if address is a known marketplace contract
const isMarketplaceAddress = (address: string): boolean => {
  const normalized = address.toLowerCase();
  return normalized === MARKETPLACE_V2_ADDRESS.toLowerCase() ||
         normalized === V1_MARKETPLACE.toLowerCase() ||
         normalized === OPEN_MARKET_ADDRESS.toLowerCase();
};

const ERC721_ABI = [
  'function tokenCounter() view returns (uint256)',
  'function maxSupply() view returns (uint256)',
  'function ownerOf(uint256 tokenId) view returns (address)',
  'function tokenURI(uint256 tokenId) view returns (string)',
  'function balanceOf(address owner) view returns (uint256)',
];

const MARKETPLACE_ABI = [
  'function listings(address collection, uint256 tokenId) view returns (address collection, uint256 tokenId, address seller, uint256 price, bool active, bool isPrivate, address allowedBuyer)',
];

// Helper function to delay execution
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Helper function to retry with exponential backoff
async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  baseDelay = 1000
): Promise<T> {
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      const isRateLimit = error?.message?.includes('Too many requests') || 
                          error?.message?.includes('rate limit') ||
                          error?.code === -32090;
      
      if (isRateLimit && attempt < maxRetries - 1) {
        const waitTime = baseDelay * Math.pow(2, attempt);
        console.log(`Rate limited, waiting ${waitTime}ms before retry ${attempt + 1}/${maxRetries}`);
        await delay(waitTime);
      } else if (attempt < maxRetries - 1) {
        await delay(baseDelay);
      }
    }
  }
  
  throw lastError;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { collectionAddress } = await req.json();

    if (!collectionAddress) {
      return new Response(
        JSON.stringify({ error: 'Collection address is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate address format (must be 42 chars: 0x + 40 hex)
    const addressRegex = /^0x[a-fA-F0-9]{40}$/;
    if (!addressRegex.test(collectionAddress)) {
      console.error(`Invalid collection address format: ${collectionAddress}`);
      return new Response(
        JSON.stringify({ error: 'Invalid collection address format', details: `Address must be 42 characters (0x + 40 hex). Got: ${collectionAddress}` }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Starting metadata sync for collection: ${collectionAddress}`);

    // Create sync status record
    const { data: syncStatus, error: syncError } = await supabase
      .from('nft_sync_status')
      .insert({
        collection_address: collectionAddress.toLowerCase(),
        status: 'running',
        sync_started_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (syncError) {
      console.error('Error creating sync status:', syncError);
      throw syncError;
    }

    // Connect to blockchain
    const provider = new ethers.JsonRpcProvider(RPC_URL);
    const collectionContract = new ethers.Contract(collectionAddress, ERC721_ABI, provider);
    const marketplaceContract = new ethers.Contract(MARKETPLACE_V2_ADDRESS, MARKETPLACE_ABI, provider);

    // Get token counter (number of minted tokens)
    let totalSupply: number;
    try {
      // Try tokenCounter first (our custom contracts use this)
      const counter = await withRetry(() => collectionContract.tokenCounter());
      totalSupply = Number(counter);
      console.log(`Token counter: ${totalSupply}`);
    } catch (error: any) {
      console.warn('tokenCounter not available, trying maxSupply:', error.message);
      try {
        // Fall back to maxSupply and scan all possible tokens
        const maxSupply = await withRetry(() => collectionContract.maxSupply());
        totalSupply = Number(maxSupply);
        console.log(`Using maxSupply: ${totalSupply}`);
      } catch (error2: any) {
        console.error('Error fetching supply info:', error2);
        await supabase
          .from('nft_sync_status')
          .update({
            status: 'failed',
            last_error: `Failed to fetch supply info: ${error2.message}`,
            sync_completed_at: new Date().toISOString(),
          })
          .eq('id', syncStatus.id);
        
        return new Response(
          JSON.stringify({ error: 'Failed to fetch supply info', details: error2.message }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    let synced = 0;
    let failed = 0;
    const errors: string[] = [];

    // Process tokens in smaller batches with delays to avoid rate limiting
    const BATCH_SIZE = 5;
    const BATCH_DELAY = 2000; // 2 seconds between batches

    for (let tokenId = 0; tokenId < totalSupply; tokenId++) {
      try {
        console.log(`Syncing token ${tokenId}/${totalSupply - 1}`);

        // Add delay every BATCH_SIZE tokens
        if (tokenId > 0 && tokenId % BATCH_SIZE === 0) {
          console.log(`Batch complete, waiting ${BATCH_DELAY}ms...`);
          await delay(BATCH_DELAY);
        }

        // Fetch owner with retry
        let owner: string;
        try {
          owner = await withRetry(() => collectionContract.ownerOf(tokenId));
        } catch (ownerError: any) {
          console.warn(`Token ${tokenId} may not exist (ownerOf failed): ${ownerError.message}`);
          continue; // Skip non-existent tokens
        }

        // Fetch metadata URI with retry
        let tokenURI: string = '';
        try {
          tokenURI = await withRetry(() => collectionContract.tokenURI(tokenId));
          
          // Convert IPFS to HTTP gateway
          if (tokenURI.startsWith('ipfs://')) {
            tokenURI = tokenURI.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
          }
        } catch (error: any) {
          console.warn(`No tokenURI for token ${tokenId}, skipping metadata fetch`);
        }

        // Fetch metadata JSON
        let metadata: any = {};
        if (tokenURI) {
          try {
            // Try fetching as-is first
            let response = await fetch(tokenURI, { signal: AbortSignal.timeout(10000) });
            
            // If 404, try with .json extension
            if (!response.ok && response.status === 404) {
              console.log(`Trying ${tokenURI}.json`);
              response = await fetch(`${tokenURI}.json`, { signal: AbortSignal.timeout(10000) });
            }
            
            if (response.ok) {
              metadata = await response.json();
              console.log(`Metadata fetched for token ${tokenId}:`, metadata.name || 'unnamed');
            } else {
              console.warn(`Failed to fetch metadata for token ${tokenId}, status: ${response.status}`);
            }
          } catch (error: any) {
            console.warn(`Failed to fetch metadata for token ${tokenId}:`, error.message);
          }
        }

        // Check marketplace listing with retry
        let isListed = false;
        let price = 0;
        try {
          const listing = await withRetry(() => marketplaceContract.listings(collectionAddress, tokenId));
          isListed = listing.active;
          if (isListed) {
            price = Number(ethers.formatEther(listing.price));
          }
        } catch (error: any) {
          console.warn(`Failed to fetch listing for token ${tokenId}:`, error.message);
        }

        // Convert image URL if IPFS
        let imageUrl = metadata.image || '';
        if (imageUrl.startsWith('ipfs://')) {
          imageUrl = imageUrl.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
        }

        // Ensure token_id is a proper integer for database
        const tokenIdInt = parseInt(String(tokenId), 10);

        // IMPORTANT: If owner is a marketplace contract, the NFT is listed!
        // In this case, we should:
        // 1. Keep is_listed = true
        // 2. Try to get the original seller from existing record or listing
        let finalOwner = owner.toLowerCase();
        let finalIsListed = isListed;
        
        if (isMarketplaceAddress(owner)) {
          console.log(`Token ${tokenId} owned by marketplace - marking as listed`);
          finalIsListed = true;
          
          // Try to get original owner from existing record
          const { data: existing } = await supabase
            .from('nft_metadata')
            .select('owner_address')
            .eq('collection_address', collectionAddress.toLowerCase())
            .eq('token_id', tokenIdInt)
            .single();
          
          if (existing?.owner_address && !isMarketplaceAddress(existing.owner_address)) {
            // Keep the original owner if we have one
            finalOwner = existing.owner_address;
            console.log(`Keeping original owner ${finalOwner} for listed token ${tokenId}`);
          }
        }

        // Upsert metadata - handle type conflicts by ensuring proper types
        const { error: upsertError } = await supabase
          .from('nft_metadata')
          .upsert({
            collection_address: collectionAddress.toLowerCase(),
            token_id: tokenIdInt,
            owner_address: finalOwner,
            name: metadata.name || `Token #${tokenId}`,
            description: metadata.description || '',
            image_url: imageUrl,
            price: price,
            metadata_uri: tokenURI,
            attributes: metadata.attributes || [],
            is_listed: finalIsListed,
            last_synced_at: new Date().toISOString(),
            chain_id: 1625,
          }, {
            onConflict: 'collection_address,token_id',
            ignoreDuplicates: false
          });

        if (upsertError) {
          console.error(`Error upserting token ${tokenId}:`, upsertError);
          
          // Try update instead if upsert failed due to type conflict
          if (upsertError.message?.includes('type')) {
            console.log(`Attempting direct update for token ${tokenId} due to type conflict`);
            const { error: updateError } = await supabase
              .from('nft_metadata')
              .update({
                owner_address: finalOwner,
                name: metadata.name || `Token #${tokenId}`,
                description: metadata.description || '',
                image_url: imageUrl,
                price: price,
                metadata_uri: tokenURI,
                attributes: metadata.attributes || [],
                is_listed: finalIsListed,
                last_synced_at: new Date().toISOString(),
              })
              .eq('collection_address', collectionAddress.toLowerCase())
              .eq('token_id', tokenIdInt);
            
            if (updateError) {
              console.error(`Update also failed for token ${tokenId}:`, updateError);
              failed++;
              errors.push(`Token ${tokenId}: ${updateError.message}`);
            } else {
              synced++;
            }
          } else {
            failed++;
            errors.push(`Token ${tokenId}: ${upsertError.message}`);
          }
        } else {
          synced++;
        }
      } catch (error: any) {
        console.error(`Error syncing token ${tokenId}:`, error);
        failed++;
        errors.push(`Token ${tokenId}: ${error.message}`);
      }
    }

    // Update sync status
    await supabase
      .from('nft_sync_status')
      .update({
        status: failed > 0 ? 'completed_with_errors' : 'completed',
        sync_completed_at: new Date().toISOString(),
        tokens_synced: synced,
        tokens_failed: failed,
        total_tokens: totalSupply,
        last_error: errors.length > 0 ? errors.slice(0, 5).join('; ') : null,
      })
      .eq('id', syncStatus.id);

    console.log(`Sync completed: ${synced} synced, ${failed} failed`);

    return new Response(
      JSON.stringify({
        success: true,
        synced,
        failed,
        total: totalSupply,
        errors: errors.slice(0, 10), // Return first 10 errors
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    console.error('Sync error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});