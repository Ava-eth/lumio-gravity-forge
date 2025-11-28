/**
 * Check which NFTs are in marketplace escrow (owned by marketplace contract)
 * This is how the blockchain scan finds active listings
 */

import { createPublicClient, http } from 'viem';

const RPC_URL = 'https://rpc.gravity.xyz';
const FACTORY_ADDRESS = '0xB1d1143d1b693b348c3b60936b27F4B24D68D131';
const MARKETPLACE_ADDRESS = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473';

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
  console.log('🔍 Checking which NFTs are in marketplace escrow...\n');

  // Get all collections
  const collections = await publicClient.readContract({
    address: FACTORY_ADDRESS,
    abi: factoryABI,
    functionName: 'getDeployedCollections',
  });

  console.log(`📦 Found ${collections.length} collections\n`);

  let totalInEscrow = 0;
  let totalActive = 0;

  // Check each collection
  for (const collection of collections) {
    try {
      // Get collection name
      const collectionName = await publicClient.readContract({
        address: collection,
        abi: collectionABI,
        functionName: 'name',
      });

      // Get token count
      const tokenCounter = await publicClient.readContract({
        address: collection,
        abi: collectionABI,
        functionName: 'tokenCounter',
      });

      console.log(`\n🖼️  ${collectionName} (${collection})`);
      console.log(`   Total NFTs: ${tokenCounter}`);

      // Check each token
      for (let tokenId = 0n; tokenId < tokenCounter; tokenId++) {
        try {
          // Check owner
          const owner = await publicClient.readContract({
            address: collection,
            abi: collectionABI,
            functionName: 'ownerOf',
            args: [tokenId],
          });

          // Is it in marketplace escrow?
          if (owner.toLowerCase() === MARKETPLACE_ADDRESS.toLowerCase()) {
            totalInEscrow++;
            console.log(`   ✅ Token #${tokenId} is in MARKETPLACE ESCROW (owner: ${owner})`);

            // Check listing status
            try {
              const listing = await publicClient.readContract({
                address: MARKETPLACE_ADDRESS,
                abi: marketplaceABI,
                functionName: 'listings',
                args: [collection, tokenId],
              });

              const [, , seller, price, active, isPrivate] = listing;
              
              if (active) {
                totalActive++;
                console.log(`      📋 ACTIVE LISTING - Price: ${price} wei, Seller: ${seller}`);
              } else {
                console.log(`      ⚠️  In escrow but listing NOT active`);
              }
            } catch (err) {
              console.log(`      ❌ Error checking listing: ${err.message}`);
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

  console.log(`\n\n📊 SUMMARY:`);
  console.log(`   NFTs in marketplace escrow: ${totalInEscrow}`);
  console.log(`   Active listings: ${totalActive}`);
}

main().catch(console.error);
