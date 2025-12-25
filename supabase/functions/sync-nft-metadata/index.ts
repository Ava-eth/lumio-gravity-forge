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
  'function totalSupply() view returns (uint256)',
  'function ownerOf(uint256 tokenId) view returns (address)',
  'function tokenURI(uint256 tokenId) view returns (string)',
  'function balanceOf(address owner) view returns (uint256)',
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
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

// Sync a single token's metadata (fast path for individual mints)
async function syncSingleToken(
  supabase: any,
  provider: any,
  collectionContract: any,
  marketplaceContract: any,
  collectionAddress: string,
  tokenId: number
): Promise<{ success: boolean; error?: string }> {
  try {
    console.log(`Syncing single token ${tokenId}...`);

    // Fetch owner with retry
    let owner: string;
    try {
      owner = await withRetry(() => collectionContract.ownerOf(tokenId));
    } catch (ownerError: any) {
      console.warn(`Token ${tokenId} may not exist (ownerOf failed): ${ownerError.message}`);
      return { success: false, error: `Token does not exist: ${ownerError.message}` };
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
        // Handle different URL types
        let fetchUrl = tokenURI;
        
        // Handle data:application/json URLs (base64 encoded metadata)
        if (tokenURI.startsWith('data:application/json')) {
          try {
            const base64Data = tokenURI.split(',')[1];
            metadata = JSON.parse(atob(base64Data));
            console.log(`Parsed base64 metadata for token ${tokenId}:`, metadata.name || 'unnamed');
          } catch (parseError: any) {
            console.warn(`Failed to parse base64 metadata for token ${tokenId}:`, parseError.message);
          }
        } else {
          // Handle ar:// (Arweave) URLs
          if (fetchUrl.startsWith('ar://')) {
            fetchUrl = fetchUrl.replace('ar://', 'https://arweave.net/');
          }
          
          let response = await fetch(fetchUrl, { signal: AbortSignal.timeout(15000) });
          
          // If 404, try with .json extension
          if (!response.ok && response.status === 404) {
            response = await fetch(`${fetchUrl}.json`, { signal: AbortSignal.timeout(15000) });
          }
          
          if (response.ok) {
            metadata = await response.json();
            console.log(`Metadata fetched for token ${tokenId}:`, metadata.name || 'unnamed');
          } else {
            console.warn(`Failed to fetch metadata for token ${tokenId}: HTTP ${response.status}`);
          }
        }
      } catch (error: any) {
        console.warn(`Failed to fetch metadata for token ${tokenId}:`, error.message);
      }
    }

    // Check marketplace listing with retry
    let isListed = false;
    let price = 0;
    try {
      const listing = await withRetry(() => marketplaceContract.listings(collectionAddress, tokenId)) as { active: boolean; price: bigint };
      isListed = listing.active;
      if (isListed) {
        price = Number(ethers.formatEther(listing.price));
      }
    } catch (error: any) {
      console.warn(`Failed to fetch listing for token ${tokenId}:`, error.message);
    }

    // Get image URL from metadata - try multiple common field names
    let imageUrl = metadata.image || metadata.image_url || metadata.imageUrl || metadata.imageURI || metadata.image_uri || '';
    
    // Handle data URI images
    if (imageUrl.startsWith('data:image')) {
      // Keep data URIs as-is
      console.log(`Token ${tokenId} has data URI image`);
    }
    // Convert IPFS to HTTP gateway
    else if (imageUrl.startsWith('ipfs://')) {
      imageUrl = imageUrl.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
    }
    // Convert Arweave to HTTP gateway
    else if (imageUrl.startsWith('ar://')) {
      imageUrl = imageUrl.replace('ar://', 'https://arweave.net/');
    }

    const tokenIdInt = parseInt(String(tokenId), 10);

    // Handle marketplace ownership
    let finalOwner = owner.toLowerCase();
    let finalIsListed = isListed;
    
    if (isMarketplaceAddress(owner)) {
      console.log(`Token ${tokenId} owned by marketplace - marking as listed`);
      finalIsListed = true;
      
      const { data: existing } = await supabase
        .from('nft_metadata')
        .select('owner_address')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', tokenIdInt)
        .single();
      
      if (existing?.owner_address && !isMarketplaceAddress(existing.owner_address)) {
        finalOwner = existing.owner_address;
      }
    }

    // Upsert metadata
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
      return { success: false, error: upsertError.message };
    }

    return { success: true };
  } catch (error: any) {
    console.error(`Error syncing token ${tokenId}:`, error);
    return { success: false, error: error.message };
  }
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

    const { 
      collectionAddress, 
      tokenId, 
      incremental = true,
      startFrom,  // Optional: start from specific token (for chunked full resync)
      batchSize = 30  // Max tokens per request (default 30 to stay under timeout)
    } = await req.json();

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

    // Connect to blockchain
    const provider = new ethers.JsonRpcProvider(RPC_URL);
    const collectionContract = new ethers.Contract(collectionAddress, ERC721_ABI, provider);
    const marketplaceContract = new ethers.Contract(MARKETPLACE_V2_ADDRESS, MARKETPLACE_ABI, provider);

    // ===== SINGLE TOKEN SYNC MODE =====
    // If tokenId is provided, only sync that specific token (fast path for mints)
    if (tokenId !== undefined && tokenId !== null) {
      console.log(`Single token sync mode: collection ${collectionAddress}, token ${tokenId}`);
      
      const result = await syncSingleToken(
        supabase, provider, collectionContract, marketplaceContract,
        collectionAddress, Number(tokenId)
      );
      
      return new Response(
        JSON.stringify({
          success: result.success,
          synced: result.success ? 1 : 0,
          failed: result.success ? 0 : 1,
          total: 1,
          mode: 'single',
          tokenId: Number(tokenId),
          error: result.error
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ===== FULL/INCREMENTAL COLLECTION SYNC MODE =====
    console.log(`Starting ${incremental ? 'incremental' : 'full'} metadata sync for collection: ${collectionAddress}`);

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

    // Get token counter (number of minted tokens)
    // Try multiple methods as different contracts use different standards
    let totalSupply: number;
    let useEventFallback = false;
    
    try {
      // Try tokenCounter first (Lumio factory contracts use this)
      const counter = await withRetry(() => collectionContract.tokenCounter());
      totalSupply = Number(counter);
      console.log(`Token counter: ${totalSupply}`);
    } catch (error: any) {
      console.warn('tokenCounter not available, trying totalSupply:', error.message);
      try {
        // Try standard ERC-721 Enumerable totalSupply (most common for external contracts)
        const supply = await withRetry(() => collectionContract.totalSupply());
        totalSupply = Number(supply);
        console.log(`Using totalSupply: ${totalSupply}`);
      } catch (error2: any) {
        console.warn('totalSupply not available, trying maxSupply:', error2.message);
        try {
          // Try maxSupply (some contracts use this)
          const maxSupply = await withRetry(() => collectionContract.maxSupply());
          totalSupply = Number(maxSupply);
          console.log(`Using maxSupply: ${totalSupply}`);
        } catch (error3: any) {
          console.warn('No supply methods available, falling back to Transfer event scanning');
          useEventFallback = true;
          totalSupply = 0;
        }
      }
    }

    // If no supply method works, scan Transfer events to find minted tokens
    let discoveredTokenIds: number[] = [];
    if (useEventFallback) {
      console.log('Scanning Transfer events to discover minted token IDs...');
      try {
        // Get Transfer events from genesis (from address 0x0 = mint)
        const filter = collectionContract.filters.Transfer(ethers.ZeroAddress);
        const events = await withRetry(() => collectionContract.queryFilter(filter, 0, 'latest'));
        
        // Extract unique token IDs from mint events
        const tokenIdSet = new Set<number>();
        for (const event of events) {
          const eventLog = event as any;
          if (eventLog.args && eventLog.args[2] !== undefined) {
            tokenIdSet.add(Number(eventLog.args[2]));
          }
        }
        discoveredTokenIds = Array.from(tokenIdSet).sort((a, b) => a - b);
        totalSupply = discoveredTokenIds.length;
        console.log(`Discovered ${totalSupply} minted tokens from Transfer events`);
      } catch (eventError: any) {
        console.error('Failed to scan Transfer events:', eventError.message);
        await supabase
          .from('nft_sync_status')
          .update({
            status: 'failed',
            last_error: `Failed to determine token supply: No supply methods and event scanning failed`,
            sync_completed_at: new Date().toISOString(),
          })
          .eq('id', syncStatus.id);
        
        return new Response(
          JSON.stringify({ 
            error: 'Failed to fetch supply info', 
            details: 'Contract does not expose tokenCounter, totalSupply, or maxSupply, and Transfer event scanning failed' 
          }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // ===== INCREMENTAL SYNC: Find where to start =====
    let startTokenId = 0;
    let alreadySynced = 0;
    
    // If startFrom is explicitly provided, use it (for chunked full resync)
    if (typeof startFrom === 'number' && startFrom >= 0) {
      startTokenId = startFrom;
      console.log(`Chunked sync: Starting from token ${startTokenId}`);
    } else if (incremental) {
      // Get the highest token_id already synced for this collection
      const { data: existingTokens, error: queryError } = await supabase
        .from('nft_metadata')
        .select('token_id')
        .eq('collection_address', collectionAddress.toLowerCase())
        .order('token_id', { ascending: false })
        .limit(1);
      
      if (!queryError && existingTokens && existingTokens.length > 0) {
        // Start from the next token after the highest synced one
        startTokenId = existingTokens[0].token_id + 1;
        alreadySynced = existingTokens[0].token_id + 1; // tokens 0 to token_id are already synced
        console.log(`Incremental sync: Starting from token ${startTokenId} (${alreadySynced} already synced)`);
      }
      
      // If we've already synced everything, just return early
      if (startTokenId >= totalSupply) {
        console.log(`All ${totalSupply} tokens already synced, nothing new to sync`);
        
        await supabase
          .from('nft_sync_status')
          .update({
            status: 'completed',
            sync_completed_at: new Date().toISOString(),
            tokens_synced: 0,
            tokens_failed: 0,
            total_tokens: totalSupply,
            last_error: null,
          })
          .eq('id', syncStatus.id);
        
        return new Response(
          JSON.stringify({
            success: true,
            synced: 0,
            failed: 0,
            total: totalSupply,
            alreadySynced: alreadySynced,
            mode: 'incremental',
            message: 'All tokens already synced'
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    let synced = 0;
    let failed = 0;
    const errors: string[] = [];

    // Determine which tokens to sync based on discovery method
    let tokensToProcess: number[] = [];
    
    if (useEventFallback && discoveredTokenIds.length > 0) {
      // Use discovered token IDs from events
      tokensToProcess = discoveredTokenIds.slice(startTokenId, startTokenId + batchSize);
      console.log(`Processing ${tokensToProcess.length} discovered tokens (event-based)`);
    } else {
      // Use sequential token IDs (standard method)
      const endTokenId = Math.min(startTokenId + batchSize, totalSupply);
      for (let i = startTokenId; i < endTokenId; i++) {
        tokensToProcess.push(i);
      }
    }
    
    const hasMore = useEventFallback 
      ? (startTokenId + batchSize < discoveredTokenIds.length)
      : (startTokenId + batchSize < totalSupply);
    
    console.log(`Syncing ${tokensToProcess.length} tokens, batchSize=${batchSize}, hasMore=${hasMore}`);

    // Process tokens in smaller internal batches with delays to avoid rate limiting
    const INTERNAL_BATCH_SIZE = 5;
    const BATCH_DELAY = 2000; // 2 seconds between internal batches

    for (let idx = 0; idx < tokensToProcess.length; idx++) {
      const tokenId = tokensToProcess[idx];
      
      // Add delay every INTERNAL_BATCH_SIZE tokens
      if (idx > 0 && idx % INTERNAL_BATCH_SIZE === 0) {
        console.log(`Internal batch complete, waiting ${BATCH_DELAY}ms...`);
        await delay(BATCH_DELAY);
      }

      console.log(`Syncing token ${tokenId} (${idx + 1}/${tokensToProcess.length})`);

      const result = await syncSingleToken(
        supabase, provider, collectionContract, marketplaceContract,
        collectionAddress, tokenId
      );

      if (result.success) {
        synced++;
      } else {
        failed++;
        if (result.error) {
          errors.push(`Token ${tokenId}: ${result.error}`);
        }
      }
    }

    // Update sync status
    const syncStatus_status = hasMore ? 'partial' : (failed > 0 ? 'completed_with_errors' : 'completed');
    await supabase
      .from('nft_sync_status')
      .update({
        status: syncStatus_status,
        sync_completed_at: hasMore ? null : new Date().toISOString(),
        tokens_synced: synced,
        tokens_failed: failed,
        total_tokens: totalSupply,
        last_error: errors.length > 0 ? errors.slice(0, 5).join('; ') : null,
      })
      .eq('id', syncStatus.id);

    console.log(`Sync batch completed: ${synced} synced, ${failed} failed, hasMore=${hasMore}`);

    const nextStartFrom = hasMore ? startTokenId + tokensToProcess.length : null;
    
    return new Response(
      JSON.stringify({
        success: true,
        synced,
        failed,
        total: totalSupply,
        alreadySynced,
        mode: incremental ? 'incremental' : 'full',
        discoveryMethod: useEventFallback ? 'events' : 'supply',
        hasMore,
        nextStartFrom,
        processedCount: tokensToProcess.length,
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
