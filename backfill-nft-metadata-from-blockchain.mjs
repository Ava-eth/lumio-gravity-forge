import { createClient } from '@supabase/supabase-js';
import { createPublicClient, http } from 'viem';
import { defineChain } from 'viem';
import 'dotenv/config';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Gravity Chain definition
const gravity = defineChain({
  id: 1625,
  name: 'Gravity',
  network: 'gravity',
  nativeCurrency: {
    decimals: 18,
    name: 'Gravity',
    symbol: 'G',
  },
  rpcUrls: {
    default: { http: ['https://rpc.gravity.xyz'] },
    public: { http: ['https://rpc.gravity.xyz'] },
  },
  blockExplorers: {
    default: { name: 'Gravity Explorer', url: 'https://explorer.gravity.xyz' },
  },
});

const publicClient = createPublicClient({
  chain: gravity,
  transport: http('https://rpc.gravity.xyz'),
});

const NFT_COLLECTION_ABI = [
  {
    "inputs": [{"internalType": "uint256","name": "tokenId","type": "uint256"}],
    "name": "ownerOf",
    "outputs": [{"internalType": "address","name": "","type": "address"}],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "totalSupply",
    "outputs": [{"internalType": "uint256","name": "","type": "uint256"}],
    "stateMutability": "view",
    "type": "function"
  }
];

async function backfillCollection(collectionAddress, collectionName) {
  console.log(`\n🔍 Processing collection: ${collectionName} (${collectionAddress})`);
  
  try {
    // Get total supply
    const totalSupply = await publicClient.readContract({
      address: collectionAddress,
      abi: NFT_COLLECTION_ABI,
      functionName: 'totalSupply',
    });
    
    console.log(`📊 Total supply: ${totalSupply}`);
    
    let created = 0;
    let updated = 0;
    let errors = 0;
    
    // Process each token
    for (let tokenId = 1; tokenId <= Number(totalSupply); tokenId++) {
      try {
        // Get owner from blockchain
        const owner = await publicClient.readContract({
          address: collectionAddress,
          abi: NFT_COLLECTION_ABI,
          functionName: 'ownerOf',
          args: [BigInt(tokenId)],
        });
        
        // Check if already exists
        const { data: existing } = await supabase
          .from('nft_metadata')
          .select('id, is_listed')
          .eq('collection_address', collectionAddress.toLowerCase())
          .eq('token_id', tokenId)
          .maybeSingle();
        
        const upsertData = {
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
        
        const { error } = await supabase
          .from('nft_metadata')
          .upsert(upsertData, {
            onConflict: 'collection_address,token_id',
          });
        
        if (error) {
          console.error(`❌ Error upserting NFT #${tokenId}:`, error.message);
          errors++;
        } else {
          if (existing) {
            updated++;
            console.log(`✅ Updated NFT #${tokenId} owner: ${owner.slice(0, 6)}...${owner.slice(-4)}`);
          } else {
            created++;
            console.log(`✅ Created NFT #${tokenId} owner: ${owner.slice(0, 6)}...${owner.slice(-4)}`);
          }
        }
        
        // Rate limiting
        if (tokenId % 10 === 0) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      } catch (tokenError) {
        console.error(`❌ Error processing NFT #${tokenId}:`, tokenError.message);
        errors++;
      }
    }
    
    console.log(`\n📈 Results for ${collectionName}:`);
    console.log(`   🆕 Created: ${created}`);
    console.log(`   ✏️  Updated: ${updated}`);
    console.log(`   ❌ Errors: ${errors}`);
    
  } catch (error) {
    console.error(`❌ Failed to process collection ${collectionName}:`, error);
  }
}

async function main() {
  console.log('🚀 Starting nft_metadata backfill from blockchain...\n');
  
  // Get all collections from user_contracts (factory-deployed collections)
  const { data: collections, error: collectionsError } = await supabase
    .from('user_contracts')
    .select('contract_address, contract_name')
    .order('created_at', { ascending: true });
  
  if (collectionsError) {
    console.error('❌ Failed to fetch collections:', collectionsError);
    process.exit(1);
  }
  
  console.log(`📦 Found ${collections.length} collections to process\n`);
  
  for (const collection of collections) {
    await backfillCollection(collection.contract_address, collection.contract_name);
  }
  
  console.log('\n✅ Backfill complete!');
}

main().catch(console.error);
