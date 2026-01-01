// Supabase Edge Function: Sync External NFTs
// Syncs NFT ownership from Gravity Explorer API to nft_metadata table
// This captures NFTs from external collections (Galxe, Fuglys, etc.) that aren't minted through Lumio Factory

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const GRAVITY_EXPLORER_API = 'https://explorer.gravity.xyz/api/v2';
const MAX_PAGES = 20; // Limit pagination to prevent timeout

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Initialize Supabase client
const supabaseClient = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
);

// Helper to delay execution
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Fetch all NFTs for a wallet from Gravity Explorer API
async function fetchWalletNFTsFromExplorer(walletAddress: string): Promise<any[]> {
  const allNFTs: any[] = [];
  let nextParams: any = null;
  let page = 1;

  do {
    let url = `${GRAVITY_EXPLORER_API}/addresses/${walletAddress}/nft?type=ERC-721`;
    if (nextParams) {
      const params = new URLSearchParams(nextParams);
      url += '&' + params.toString();
    }

    try {
      const response = await fetch(url);
      if (!response.ok) {
        console.error(`Explorer API error: ${response.status}`);
        break;
      }

      const data = await response.json();
      
      if (data.items && data.items.length > 0) {
        allNFTs.push(...data.items);
      }

      nextParams = data.next_page_params;
      page++;

      // Small delay between pages to be nice to the API
      if (nextParams) {
        await delay(100);
      }
    } catch (error) {
      console.error(`Error fetching page ${page}:`, error);
      break;
    }
  } while (nextParams && page < MAX_PAGES);

  console.log(`Fetched ${allNFTs.length} NFTs from Explorer for ${walletAddress}`);
  return allNFTs;
}

// Fetch collection info from Explorer
async function fetchCollectionInfo(collectionAddress: string): Promise<any> {
  try {
    const response = await fetch(`${GRAVITY_EXPLORER_API}/tokens/${collectionAddress}`);
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

// Fetch NFT metadata from Explorer
async function fetchNFTMetadata(collectionAddress: string, tokenId: string): Promise<any> {
  try {
    const response = await fetch(`${GRAVITY_EXPLORER_API}/tokens/${collectionAddress}/instances/${tokenId}`);
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

// Ensure user exists in database
async function ensureUserExists(walletAddress: string): Promise<string | null> {
  const normalized = walletAddress.toLowerCase();
  
  const { data: existing } = await supabaseClient
    .from('users')
    .select('id')
    .ilike('wallet_address', normalized)
    .single();
  
  if (existing) return existing.id;
  
  const displayName = `User ${normalized.slice(0, 6)}...${normalized.slice(-4)}`;
  const { data: newUser, error } = await supabaseClient
    .from('users')
    .insert({
      wallet_address: normalized,
      display_name: displayName,
      bio: '',
      avatar_url: '',
      is_verified_creator: false,
      galxe_passport_verified: false,
      profile_completed: false,
    })
    .select('id')
    .single();
  
  if (error) {
    console.error('Failed to create user:', error);
    return null;
  }
  
  return newUser?.id || null;
}

// Upsert NFT metadata
async function upsertNFTMetadata(
  collectionAddress: string,
  tokenId: number,
  ownerAddress: string,
  metadata: any
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabaseClient
      .from('nft_metadata')
      .upsert({
        collection_address: collectionAddress.toLowerCase(),
        token_id: tokenId,
        owner_address: ownerAddress.toLowerCase(),
        name: metadata?.name || `NFT #${tokenId}`,
        description: metadata?.description || '',
        image_url: metadata?.image || metadata?.image_url || '',
        metadata_uri: metadata?.token_uri || metadata?.metadata_uri || '',
        attributes: metadata?.attributes || [],
        is_listed: false,
        chain_id: 1625,
        last_synced_at: new Date().toISOString(),
      }, {
        onConflict: 'collection_address,token_id',
        ignoreDuplicates: false,
      });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// Main sync function for a single wallet
async function syncWalletNFTs(walletAddress: string): Promise<{
  synced: number;
  skipped: number;
  errors: number;
  collections: string[];
}> {
  const result = { synced: 0, skipped: 0, errors: 0, collections: new Set<string>() };
  
  // Ensure user exists
  await ensureUserExists(walletAddress);
  
  // Fetch all NFTs from Explorer
  const nfts = await fetchWalletNFTsFromExplorer(walletAddress);
  
  if (nfts.length === 0) {
    console.log(`No NFTs found for ${walletAddress}`);
    return { ...result, collections: [] };
  }

  // Group NFTs by collection for efficient processing
  const nftsByCollection = new Map<string, any[]>();
  
  for (const nft of nfts) {
    // Handle both old and new API response formats
    // Gravity Explorer uses address_hash in token object
    const collectionAddress = nft.token?.address_hash || nft.token?.address || nft.contract_address;
    if (!collectionAddress) {
      result.skipped++;
      continue;
    }
    
    const addr = collectionAddress.toLowerCase();
    if (!nftsByCollection.has(addr)) {
      nftsByCollection.set(addr, []);
    }
    nftsByCollection.get(addr)!.push(nft);
    result.collections.add(addr);
  }

  console.log(`Processing ${nftsByCollection.size} collections with ${nfts.length} total NFTs`);

  // Process each collection
  for (const [collectionAddress, collectionNFTs] of nftsByCollection) {
    // Check if collection exists in user_contracts (Lumio Factory collection)
    const { data: existingCollection } = await supabaseClient
      .from('user_contracts')
      .select('contract_address')
      .ilike('contract_address', collectionAddress)
      .single();

    // If it's a Lumio Factory collection, skip - it's handled by index-nft-mints
    if (existingCollection) {
      console.log(`Skipping Lumio Factory collection: ${collectionAddress}`);
      result.skipped += collectionNFTs.length;
      continue;
    }

    // Process external collection NFTs
    for (const nft of collectionNFTs) {
      const tokenId = nft.id || nft.token_id;
      if (!tokenId) {
        result.skipped++;
        continue;
      }

      // Check if NFT already exists with same owner
      const { data: existing } = await supabaseClient
        .from('nft_metadata')
        .select('owner_address')
        .eq('collection_address', collectionAddress)
        .eq('token_id', Number(tokenId))
        .single();

      // Skip if already synced with correct owner
      if (existing?.owner_address?.toLowerCase() === walletAddress.toLowerCase()) {
        result.skipped++;
        continue;
      }

      // Try to get metadata from Explorer
      let metadata = nft.metadata || {};
      if (!metadata.name && !metadata.image) {
        const fetchedMeta = await fetchNFTMetadata(collectionAddress, tokenId.toString());
        if (fetchedMeta) {
          metadata = {
            name: fetchedMeta.metadata?.name || nft.token?.name || `NFT #${tokenId}`,
            description: fetchedMeta.metadata?.description || '',
            image: fetchedMeta.metadata?.image || fetchedMeta.image_url || '',
            attributes: fetchedMeta.metadata?.attributes || [],
            token_uri: fetchedMeta.token_uri || '',
          };
        }
      }

      // Use token name as fallback
      if (!metadata.name) {
        metadata.name = nft.token?.name ? `${nft.token.name} #${tokenId}` : `NFT #${tokenId}`;
      }

      const syncResult = await upsertNFTMetadata(
        collectionAddress,
        Number(tokenId),
        walletAddress,
        metadata
      );

      if (syncResult.success) {
        result.synced++;
      } else {
        console.error(`Failed to sync NFT ${collectionAddress}:${tokenId}: ${syncResult.error}`);
        result.errors++;
      }

      // Small delay to avoid overwhelming the database
      if (result.synced % 10 === 0) {
        await delay(50);
      }
    }
  }

  return {
    synced: result.synced,
    skipped: result.skipped,
    errors: result.errors,
    collections: Array.from(result.collections),
  };
}

// Batch sync multiple wallets (for cron job)
async function batchSyncWallets(limit: number = 50): Promise<{
  walletsProcessed: number;
  totalSynced: number;
  totalErrors: number;
}> {
  // Get active users who have logged in recently or have activity
  const { data: users, error } = await supabaseClient
    .from('users')
    .select('wallet_address')
    .not('wallet_address', 'is', null)
    .order('updated_at', { ascending: false })
    .limit(limit);

  if (error || !users) {
    console.error('Failed to fetch users:', error);
    return { walletsProcessed: 0, totalSynced: 0, totalErrors: 0 };
  }

  let totalSynced = 0;
  let totalErrors = 0;

  for (const user of users) {
    if (!user.wallet_address) continue;

    console.log(`Syncing NFTs for ${user.wallet_address}...`);
    
    try {
      const result = await syncWalletNFTs(user.wallet_address);
      totalSynced += result.synced;
      totalErrors += result.errors;
      
      console.log(`Synced ${result.synced} NFTs, ${result.skipped} skipped, ${result.errors} errors`);
    } catch (err) {
      console.error(`Error syncing wallet ${user.wallet_address}:`, err);
      totalErrors++;
    }

    // Delay between wallets
    await delay(200);
  }

  return {
    walletsProcessed: users.length,
    totalSynced,
    totalErrors,
  };
}

// HTTP Handler
Deno.serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get('action') || 'single';

    if (action === 'batch') {
      // Batch sync for cron job
      const limit = parseInt(url.searchParams.get('limit') || '50');
      console.log(`Starting batch sync for ${limit} wallets...`);
      
      const result = await batchSyncWallets(limit);
      
      return new Response(JSON.stringify({
        success: true,
        action: 'batch',
        ...result,
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Single wallet sync
    let walletAddress: string | null = null;

    if (req.method === 'POST') {
      const body = await req.json();
      walletAddress = body.walletAddress || body.wallet_address;
    } else {
      walletAddress = url.searchParams.get('wallet');
    }

    if (!walletAddress) {
      return new Response(JSON.stringify({
        success: false,
        error: 'wallet address is required',
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`Syncing external NFTs for wallet: ${walletAddress}`);
    
    const result = await syncWalletNFTs(walletAddress);

    return new Response(JSON.stringify({
      success: true,
      wallet: walletAddress,
      ...result,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('Error in sync-external-nfts:', error);
    return new Response(JSON.stringify({
      success: false,
      error: error.message,
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
