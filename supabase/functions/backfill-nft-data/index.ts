// Supabase Edge Function: On-Demand NFT Backfill
// Manually triggered to backfill historical NFT data for specific collections or date ranges
// Use this for initial setup or to catch up after downtime

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { createPublicClient, http, parseAbiItem } from 'https://esm.sh/viem@2.x';

const GRAVITY_RPC = 'https://rpc.gravity.xyz';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const NFTMintedEvent = parseAbiItem('event NFTMinted(address indexed minter, uint256 indexed tokenId, uint256 mintPrice)');

const NFT_COLLECTION_ABI = [
  {
    "inputs": [],
    "name": "totalSupply",
    "outputs": [{"internalType": "uint256", "name": "", "type": "uint256"}],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{"internalType": "uint256", "name": "tokenId", "type": "uint256"}],
    "name": "ownerOf",
    "outputs": [{"internalType": "address", "name": "", "type": "address"}],
    "stateMutability": "view",
    "type": "function"
  }
] as const;

const supabaseClient = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
);

const publicClient = createPublicClient({
  transport: http(GRAVITY_RPC),
  chain: {
    id: 1625,
    name: 'Gravity',
    network: 'gravity',
    nativeCurrency: { name: 'Gravity', symbol: 'G', decimals: 18 },
    rpcUrls: {
      default: { http: [GRAVITY_RPC] },
      public: { http: [GRAVITY_RPC] },
    },
  },
});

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

async function backfillCollectionBySupply(
  collectionAddress: string,
  collectionName: string
): Promise<{ created: number; updated: number; errors: number }> {
  const stats = { created: 0, updated: 0, errors: 0 };
  
  try {
    console.log(`\n📦 Backfilling ${collectionName} by scanning totalSupply...`);
    
    // Get total supply
    const totalSupply = await publicClient.readContract({
      address: collectionAddress as `0x${string}`,
      abi: NFT_COLLECTION_ABI,
      functionName: 'totalSupply',
    });
    
    console.log(`   Total supply: ${totalSupply}`);
    
    // Process each token
    for (let tokenId = 1; tokenId <= Number(totalSupply); tokenId++) {
      try {
        // Get current owner
        const owner = await publicClient.readContract({
          address: collectionAddress as `0x${string}`,
          abi: NFT_COLLECTION_ABI,
          functionName: 'ownerOf',
          args: [BigInt(tokenId)],
        });
        
        // Ensure user exists
        await ensureUserExists(owner);
        
        // Check if already exists
        const { data: existing } = await supabaseClient
          .from('nft_metadata')
          .select('id, is_listed')
          .eq('collection_address', collectionAddress.toLowerCase())
          .eq('token_id', tokenId)
          .maybeSingle();
        
        const upsertData: any = {
          collection_address: collectionAddress.toLowerCase(),
          token_id: tokenId,
          owner_address: owner.toLowerCase(),
          name: `${collectionName} #${tokenId}`,
          description: `NFT from ${collectionName} collection`,
          last_synced_at: new Date().toISOString(),
        };
        
        // Only set is_listed: false for NEW entries
        if (!existing) {
          upsertData.is_listed = false;
        }
        
        const { error } = await supabaseClient
          .from('nft_metadata')
          .upsert(upsertData, {
            onConflict: 'collection_address,token_id',
          });
        
        if (error) {
          console.error(`   ❌ Error NFT #${tokenId}:`, error.message);
          stats.errors++;
        } else {
          if (existing) {
            stats.updated++;
          } else {
            stats.created++;
          }
          
          if (tokenId % 10 === 0) {
            console.log(`   ✅ Processed ${tokenId}/${totalSupply}...`);
          }
        }
        
        // Rate limiting
        if (tokenId % 10 === 0) {
          await new Promise(resolve => setTimeout(resolve, 200));
        }
        
      } catch (tokenError: any) {
        console.error(`   ❌ Error processing token ${tokenId}:`, tokenError.message);
        stats.errors++;
      }
    }
    
    console.log(`   ✅ Complete: ${stats.created} created, ${stats.updated} updated, ${stats.errors} errors`);
    
  } catch (error: any) {
    console.error(`❌ Failed to backfill collection:`, error);
  }
  
  return stats;
}

async function backfillCollectionByEvents(
  collectionAddress: string,
  collectionName: string,
  fromBlock: bigint,
  toBlock: bigint
): Promise<{ processed: number; errors: number }> {
  const stats = { processed: 0, errors: 0 };
  
  try {
    console.log(`\n📦 Backfilling ${collectionName} by scanning events (blocks ${fromBlock}-${toBlock})...`);
    
    // Get all NFTMinted events
    const logs = await publicClient.getLogs({
      address: collectionAddress as `0x${string}`,
      event: NFTMintedEvent,
      fromBlock,
      toBlock,
    });
    
    console.log(`   Found ${logs.length} mint events`);
    
    for (const log of logs) {
      try {
        const { minter, tokenId } = log.args as { minter: string; tokenId: bigint };
        
        // Ensure user exists
        const userId = await ensureUserExists(minter);
        if (!userId) {
          stats.errors++;
          continue;
        }
        
        // Insert/update nft_metadata
        const { error: metadataError } = await supabaseClient
          .from('nft_metadata')
          .upsert({
            collection_address: collectionAddress.toLowerCase(),
            token_id: Number(tokenId),
            owner_address: minter.toLowerCase(),
            name: `${collectionName} #${tokenId}`,
            description: `NFT from ${collectionName} collection`,
            is_listed: false,
            last_synced_at: new Date().toISOString(),
          }, {
            onConflict: 'collection_address,token_id',
          });
        
        if (metadataError) {
          console.error(`   ❌ Error NFT #${tokenId}:`, metadataError.message);
          stats.errors++;
        } else {
          stats.processed++;
        }
        
        // Record activity if not exists
        const { data: existingActivity } = await supabaseClient
          .from('activities')
          .select('id')
          .eq('transaction_hash', log.transactionHash)
          .eq('activity_type', 'mint')
          .maybeSingle();
        
        if (!existingActivity) {
          await supabaseClient
            .from('activities')
            .insert({
              user_id: userId,
              activity_type: 'mint',
              from_address: minter.toLowerCase(),
              nft_name: `${collectionName} #${tokenId}`,
              collection_address: collectionAddress.toLowerCase(),
              token_id: Number(tokenId),
              transaction_hash: log.transactionHash,
              currency: 'G',
              created_at: new Date().toISOString(),
            });
        }
        
      } catch (eventError: any) {
        console.error(`   ❌ Error processing event:`, eventError.message);
        stats.errors++;
      }
    }
    
    console.log(`   ✅ Complete: ${stats.processed} processed, ${stats.errors} errors`);
    
  } catch (error: any) {
    console.error(`❌ Failed to backfill from events:`, error);
  }
  
  return stats;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { 
      method = 'supply', // 'supply' or 'events'
      collectionAddress,
      fromBlock,
      toBlock,
      allCollections = false 
    } = await req.json();
    
    console.log('🚀 Starting backfill...\n');
    console.log(`   Method: ${method}`);
    console.log(`   All collections: ${allCollections}`);
    
    const totalStats = {
      collectionsProcessed: 0,
      nftsCreated: 0,
      nftsUpdated: 0,
      errors: 0,
    };
    
    let collections: any[] = [];
    
    if (allCollections) {
      // Get all factory collections
      const { data, error } = await supabaseClient
        .from('user_contracts')
        .select('contract_address, contract_name')
        .order('created_at', { ascending: true });
      
      if (error) throw error;
      collections = data;
      
    } else if (collectionAddress) {
      // Single collection
      const { data, error } = await supabaseClient
        .from('user_contracts')
        .select('contract_address, contract_name')
        .eq('contract_address', collectionAddress.toLowerCase())
        .single();
      
      if (error) throw error;
      collections = [data];
      
    } else {
      throw new Error('Either collectionAddress or allCollections=true must be provided');
    }
    
    console.log(`📦 Processing ${collections.length} collections\n`);
    
    // Process each collection
    for (const collection of collections) {
      totalStats.collectionsProcessed++;
      
      if (method === 'events') {
        const currentBlock = await publicClient.getBlockNumber();
        const from = fromBlock ? BigInt(fromBlock) : currentBlock - 50000n; // Last ~3 days
        const to = toBlock ? BigInt(toBlock) : currentBlock;
        
        const stats = await backfillCollectionByEvents(
          collection.contract_address,
          collection.contract_name,
          from,
          to
        );
        
        totalStats.nftsCreated += stats.processed;
        totalStats.errors += stats.errors;
        
      } else {
        // Default: scan by totalSupply
        const stats = await backfillCollectionBySupply(
          collection.contract_address,
          collection.contract_name
        );
        
        totalStats.nftsCreated += stats.created;
        totalStats.nftsUpdated += stats.updated;
        totalStats.errors += stats.errors;
      }
      
      // Rate limiting between collections
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    console.log(`\n✅ Backfill complete!`);
    console.log(`📊 Total Stats:`);
    console.log(`   Collections: ${totalStats.collectionsProcessed}`);
    console.log(`   Created: ${totalStats.nftsCreated}`);
    console.log(`   Updated: ${totalStats.nftsUpdated}`);
    console.log(`   Errors: ${totalStats.errors}`);
    
    return new Response(
      JSON.stringify({
        success: true,
        stats: totalStats,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
    
  } catch (error: any) {
    console.error('❌ Fatal error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
