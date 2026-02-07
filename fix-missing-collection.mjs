// Fix missing collection record for 0xc64e8edc45ab9e0ce85007eaaabc2ec09332c1a1
import { createClient } from '@supabase/supabase-js';
import { createPublicClient, http } from 'viem';

const SUPABASE_URL = 'https://yzwpopfjxrfpctykwxqd.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl6d3BvcGZqeHJmcGN0eWt3eHFkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzQ0NDA0MTAsImV4cCI6MjA1MDAxNjQxMH0.kFfaJd2sgb-NATl9FPHj0aLjp_L6oggIRFSKHp8aQGg';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const COLLECTION_ADDRESS = '0xc64e8edc45ab9e0ce85007eaaabc2ec09332c1a1';
const OWNER_ADDRESS = '0x3095918ff5a4e54DacE271A7882cf67b62970189';

const gravityChain = {
  id: 1625,
  name: 'Gravity',
  rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } },
};

const publicClient = createPublicClient({
  chain: gravityChain,
  transport: http('https://rpc.gravity.xyz'),
});

// Basic ERC721 ABI for reading contract info
const ERC721_ABI = [
  { inputs: [], name: 'name', outputs: [{ type: 'string' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'symbol', outputs: [{ type: 'string' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'owner', outputs: [{ type: 'address' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'totalSupply', outputs: [{ type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'maxSupply', outputs: [{ type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'mintPrice', outputs: [{ type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'baseTokenURI', outputs: [{ type: 'string' }], stateMutability: 'view', type: 'function' },
];

async function main() {
  console.log('=== Fixing Missing Collection ===\n');
  console.log('Collection:', COLLECTION_ADDRESS);
  console.log('Owner:', OWNER_ADDRESS);
  
  // 1. Check if owner exists in users table
  console.log('\n1. Checking if owner exists in users table...');
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('*')
    .ilike('wallet_address', OWNER_ADDRESS)
    .maybeSingle();
  
  if (userError) {
    console.error('Error checking user:', userError);
  } else if (user) {
    console.log('✅ User exists:', user.display_name || user.wallet_address);
  } else {
    console.log('❌ User NOT found - need to create');
    // Create user
    const displayName = `User ${OWNER_ADDRESS.slice(0, 6)}...${OWNER_ADDRESS.slice(-4)}`;
    const { data: newUser, error: createError } = await supabase
      .from('users')
      .insert({
        wallet_address: OWNER_ADDRESS.toLowerCase(),
        display_name: displayName,
        bio: '',
        avatar_url: '',
        is_verified_creator: false,
      })
      .select()
      .single();
    
    if (createError) {
      console.error('Error creating user:', createError);
    } else {
      console.log('✅ Created user:', newUser.display_name);
    }
  }
  
  // 2. Get contract details from blockchain
  console.log('\n2. Fetching contract details from blockchain...');
  let contractName = 'Unknown';
  let contractSymbol = 'UNK';
  let maxSupply = 0;
  let mintPrice = '0';
  let baseUri = '';
  
  try {
    contractName = await publicClient.readContract({
      address: COLLECTION_ADDRESS,
      abi: ERC721_ABI,
      functionName: 'name',
    });
    console.log('  Name:', contractName);
  } catch (e) {
    console.log('  Name: (failed to read)');
  }
  
  try {
    contractSymbol = await publicClient.readContract({
      address: COLLECTION_ADDRESS,
      abi: ERC721_ABI,
      functionName: 'symbol',
    });
    console.log('  Symbol:', contractSymbol);
  } catch (e) {
    console.log('  Symbol: (failed to read)');
  }
  
  try {
    maxSupply = Number(await publicClient.readContract({
      address: COLLECTION_ADDRESS,
      abi: ERC721_ABI,
      functionName: 'maxSupply',
    }));
    console.log('  Max Supply:', maxSupply);
  } catch (e) {
    console.log('  Max Supply: (failed to read)');
  }
  
  try {
    const price = await publicClient.readContract({
      address: COLLECTION_ADDRESS,
      abi: ERC721_ABI,
      functionName: 'mintPrice',
    });
    mintPrice = price.toString();
    console.log('  Mint Price:', mintPrice, 'wei');
  } catch (e) {
    console.log('  Mint Price: (failed to read)');
  }
  
  try {
    baseUri = await publicClient.readContract({
      address: COLLECTION_ADDRESS,
      abi: ERC721_ABI,
      functionName: 'baseTokenURI',
    });
    console.log('  Base URI:', baseUri || '(empty)');
  } catch (e) {
    console.log('  Base URI: (failed to read)');
  }
  
  // 3. Check if collection already exists in user_contracts
  console.log('\n3. Checking if collection exists in user_contracts...');
  const { data: existingContract, error: contractError } = await supabase
    .from('user_contracts')
    .select('*')
    .ilike('contract_address', COLLECTION_ADDRESS)
    .maybeSingle();
  
  if (existingContract) {
    console.log('✅ Collection already exists in user_contracts');
    console.log('   ID:', existingContract.id);
  } else {
    console.log('❌ Collection NOT in user_contracts - inserting...');
    
    const { data: inserted, error: insertError } = await supabase
      .from('user_contracts')
      .insert({
        wallet_address: OWNER_ADDRESS.toLowerCase(),
        contract_address: COLLECTION_ADDRESS.toLowerCase(),
        contract_name: contractName || 'Unknown Collection',
        contract_symbol: contractSymbol || 'UNK',
        contract_type: 'ERC721',
        max_supply: maxSupply || 10000,
        mint_price: mintPrice || '0',
        base_uri: baseUri || '',
        is_minting_enabled: true,
        is_public: true,
        factory_version: 'v2', // Assuming V2 since that's current default
      })
      .select()
      .single();
    
    if (insertError) {
      console.error('Error inserting collection:', insertError);
    } else {
      console.log('✅ Inserted collection into user_contracts');
      console.log('   ID:', inserted.id);
    }
  }
  
  // 4. Check activities table
  console.log('\n4. Checking activities table for deploy event...');
  const { data: activities, error: actError } = await supabase
    .from('activities')
    .select('*')
    .ilike('collection_address', COLLECTION_ADDRESS)
    .limit(10);
  
  if (actError) {
    console.error('Error checking activities:', actError);
  } else if (activities && activities.length > 0) {
    console.log('✅ Found', activities.length, 'activities for this collection');
    activities.forEach(a => console.log('  -', a.activity_type, a.created_at));
  } else {
    console.log('❌ No activities found - inserting deploy activity...');
    
    const { error: actInsertError } = await supabase
      .from('activities')
      .insert({
        activity_type: 'deploy',
        wallet_address: OWNER_ADDRESS.toLowerCase(),
        collection_address: COLLECTION_ADDRESS.toLowerCase(),
        collection_name: contractName || 'Unknown Collection',
        metadata: {
          contract_name: contractName,
          contract_symbol: contractSymbol,
          max_supply: maxSupply,
          factory_version: 'v2',
        },
      });
    
    if (actInsertError) {
      console.error('Error inserting activity:', actInsertError);
    } else {
      console.log('✅ Inserted deploy activity');
    }
  }
  
  // 5. Check marketplace_collections
  console.log('\n5. Checking marketplace_collections...');
  const { data: marketColl, error: marketError } = await supabase
    .from('marketplace_collections')
    .select('*')
    .ilike('contract_address', COLLECTION_ADDRESS)
    .maybeSingle();
  
  if (marketColl) {
    console.log('✅ Collection exists in marketplace_collections');
  } else {
    console.log('❌ Not in marketplace_collections - inserting...');
    
    const { error: marketInsertError } = await supabase
      .from('marketplace_collections')
      .insert({
        contract_address: COLLECTION_ADDRESS.toLowerCase(),
        name: contractName || 'Unknown Collection',
        symbol: contractSymbol || 'UNK',
        creator_address: OWNER_ADDRESS.toLowerCase(),
        collection_type: 'lumio',
        is_verified: false,
        floor_price: null,
        total_volume: '0',
        total_sales: 0,
        holder_count: 0,
        nft_count: 0,
      });
    
    if (marketInsertError) {
      console.error('Error inserting to marketplace_collections:', marketInsertError);
    } else {
      console.log('✅ Inserted into marketplace_collections');
    }
  }
  
  console.log('\n=== Done ===');
}

main().catch(console.error);
