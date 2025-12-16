import { createClient } from '@supabase/supabase-js';
import { createPublicClient, http } from 'viem';
import { defineChain } from 'viem';

const gravity = defineChain({
  id: 1625,
  name: 'Gravity',
  network: 'gravity',
  nativeCurrency: { name: 'Gravity', symbol: 'G', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://rpc.gravity.xyz'] },
    public: { http: ['https://rpc.gravity.xyz'] },
  },
});

const publicClient = createPublicClient({
  chain: gravity,
  transport: http(),
});

const supabase = createClient(
  'https://yvjgwkgqpikeesmqxndt.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl2amd3a2dxcGlrZWVzbXF4bmR0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzI4MjI0NDYsImV4cCI6MjA0ODM5ODQ0Nn0.P4SPrfAqpAD8CQzSxI0Z25NfoB4EyF5rypMgNf4WSIQ'
);

const MARKETPLACE_V1 = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473';
const MARKETPLACE_V2 = '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140';

const ERC721_ABI = [
  {
    inputs: [{ name: 'owner', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'owner', type: 'address' }, { name: 'index', type: 'uint256' }],
    name: 'tokenOfOwnerByIndex',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
];

const MARKETPLACE_V2_ABI = [
  {
    inputs: [
      { name: 'collection', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
    ],
    name: 'listings',
    outputs: [
      { name: 'seller', type: 'address' },
      { name: 'price', type: 'uint256' },
      { name: 'isActive', type: 'bool' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
];

const MARKETPLACE_V1_ABI = [
  {
    inputs: [
      { name: 'nftContract', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
    ],
    name: 'listings',
    outputs: [
      { name: 'seller', type: 'address' },
      { name: 'price', type: 'uint256' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
];

async function getAllNFTsInEscrow(collectionAddress, marketplaceAddress) {
  try {
    const balance = await publicClient.readContract({
      address: collectionAddress,
      abi: ERC721_ABI,
      functionName: 'balanceOf',
      args: [marketplaceAddress],
    });

    console.log(`  ${collectionAddress}: ${balance} NFTs in escrow`);

    const tokenIds = [];
    for (let i = 0; i < Number(balance); i++) {
      const tokenId = await publicClient.readContract({
        address: collectionAddress,
        abi: ERC721_ABI,
        functionName: 'tokenOfOwnerByIndex',
        args: [marketplaceAddress, BigInt(i)],
      });
      tokenIds.push(Number(tokenId));
    }

    return tokenIds;
  } catch (error) {
    console.log(`  ⚠️ ${collectionAddress}: Not enumerable or error:`, error.message);
    return [];
  }
}

async function getListingDetails(collectionAddress, tokenId, marketplaceAddress, isV2) {
  try {
    const listing = await publicClient.readContract({
      address: marketplaceAddress,
      abi: isV2 ? MARKETPLACE_V2_ABI : MARKETPLACE_V1_ABI,
      functionName: 'listings',
      args: [collectionAddress, BigInt(tokenId)],
    });

    if (isV2) {
      const [seller, price, isActive] = listing;
      return { seller, price: price.toString(), isActive };
    } else {
      const [seller, price] = listing;
      return { seller, price: price.toString(), isActive: price > 0 };
    }
  } catch (error) {
    console.log(`    ❌ Error getting listing for ${collectionAddress}/${tokenId}:`, error.message);
    return null;
  }
}

async function backfillFromBlockchain() {
  console.log('🔍 Scanning blockchain for NFTs in marketplace escrow...\n');

  // Get all collections from nft_metadata
  const { data: collections, error } = await supabase
    .from('nft_metadata')
    .select('collection_address')
    .eq('owner_address', MARKETPLACE_V2.toLowerCase())
    .or(`owner_address.eq.${MARKETPLACE_V1.toLowerCase()}`);

  if (error) {
    console.error('Error fetching collections:', error);
    return;
  }

  const uniqueCollections = [...new Set(collections.map(c => c.collection_address))];
  console.log(`Found ${uniqueCollections.length} collections with NFTs in escrow\n`);

  let totalFixed = 0;
  let totalSkipped = 0;

  // Check V2 marketplace
  console.log('=== Marketplace V2 ===');
  for (const collection of uniqueCollections) {
    const tokenIds = await getAllNFTsInEscrow(collection, MARKETPLACE_V2);
    
    for (const tokenId of tokenIds) {
      const listing = await getListingDetails(collection, tokenId, MARKETPLACE_V2, true);
      
      if (listing && listing.isActive && listing.seller !== '0x0000000000000000000000000000000000000000') {
        console.log(`  ✅ ${collection}/${tokenId}: seller=${listing.seller.slice(0,10)}..., price=${listing.price}`);
        
        // Update nft_metadata
        await supabase
          .from('nft_metadata')
          .update({
            is_listed: true,
            price: listing.price,
            seller_address: listing.seller.toLowerCase(),
            marketplace_contract: MARKETPLACE_V2.toLowerCase(),
            owner_address: MARKETPLACE_V2.toLowerCase(),
            updated_at: new Date().toISOString(),
          })
          .eq('collection_address', collection.toLowerCase())
          .eq('token_id', tokenId);

        // Upsert marketplace_items
        await supabase
          .from('marketplace_items')
          .upsert({
            contract_address: collection.toLowerCase(),
            token_id: tokenId,
            seller_wallet_address: listing.seller.toLowerCase(),
            marketplace_contract: MARKETPLACE_V2.toLowerCase(),
            price: listing.price,
            currency: 'G',
            listing_type: 'fixed_price',
            is_active: true,
            updated_at: new Date().toISOString(),
          }, {
            onConflict: 'token_id,contract_address',
          });

        totalFixed++;
      } else {
        totalSkipped++;
      }
    }
  }

  // Check V1 marketplace
  console.log('\n=== Marketplace V1 ===');
  const { data: v1Collections } = await supabase
    .from('nft_metadata')
    .select('collection_address')
    .eq('owner_address', MARKETPLACE_V1.toLowerCase());

  const uniqueV1Collections = [...new Set(v1Collections?.map(c => c.collection_address) || [])];
  
  for (const collection of uniqueV1Collections) {
    const tokenIds = await getAllNFTsInEscrow(collection, MARKETPLACE_V1);
    
    for (const tokenId of tokenIds) {
      const listing = await getListingDetails(collection, tokenId, MARKETPLACE_V1, false);
      
      if (listing && listing.isActive && listing.seller !== '0x0000000000000000000000000000000000000000') {
        console.log(`  ✅ ${collection}/${tokenId}: seller=${listing.seller.slice(0,10)}..., price=${listing.price}`);
        
        await supabase
          .from('nft_metadata')
          .update({
            is_listed: true,
            price: listing.price,
            seller_address: listing.seller.toLowerCase(),
            marketplace_contract: MARKETPLACE_V1.toLowerCase(),
            owner_address: MARKETPLACE_V1.toLowerCase(),
            updated_at: new Date().toISOString(),
          })
          .eq('collection_address', collection.toLowerCase())
          .eq('token_id', tokenId);

        await supabase
          .from('marketplace_items')
          .upsert({
            contract_address: collection.toLowerCase(),
            token_id: tokenId,
            seller_wallet_address: listing.seller.toLowerCase(),
            marketplace_contract: MARKETPLACE_V1.toLowerCase(),
            price: listing.price,
            currency: 'G',
            listing_type: 'fixed_price',
            is_active: true,
            updated_at: new Date().toISOString(),
          }, {
            onConflict: 'token_id,contract_address',
          });

        totalFixed++;
      } else {
        totalSkipped++;
      }
    }
  }

  console.log(`\n📊 Summary:`);
  console.log(`  ✅ Fixed: ${totalFixed}`);
  console.log(`  ⏭️  Skipped: ${totalSkipped}`);
}

backfillFromBlockchain().catch(console.error);
