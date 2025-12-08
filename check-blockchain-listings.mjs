import { createPublicClient, http } from 'viem';

const gravity = {
  id: 1625,
  name: 'Gravity',
  network: 'gravity',
  nativeCurrency: { name: 'Gravity', symbol: 'G', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://rpc.gravity.xyz'] },
    public: { http: ['https://rpc.gravity.xyz'] },
  },
};

const client = createPublicClient({
  chain: gravity,
  transport: http(),
});

// V1 (Lumio) Marketplace
const V1_MARKETPLACE = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473';
// V2 Marketplace
const V2_MARKETPLACE = '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140';

const marketplaceABI = [
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "getListingWithURI",
    outputs: [
      {
        components: [
          { internalType: "address", name: "collection", type: "address" },
          { internalType: "uint256", name: "tokenId", type: "uint256" },
          { internalType: "address", name: "seller", type: "address" },
          { internalType: "uint256", name: "price", type: "uint256" },
          { internalType: "bool", name: "active", type: "bool" },
          { internalType: "bool", name: "isPrivate", type: "bool" },
          { internalType: "address", name: "allowedBuyer", type: "address" },
        ],
        internalType: "struct LumioMarketplace.Listing",
        name: "listing",
        type: "tuple",
      },
      { internalType: "string", name: "tokenURI", type: "string" },
    ],
    stateMutability: "view",
    type: "function",
  }
];

// Sample collection to check (TESR)
const TESR_COLLECTION = '0x74316de712d9db0eb8c2f247ff7689154def6c7b';

async function checkBlockchain() {
  console.log('=== Checking V1 Marketplace Listings on Blockchain ===\n');
  
  // Check specific listings that were marked inactive in DB
  for (const tokenId of [3, 6, 12, 22, 31, 35, 39, 43]) {
    try {
      const [listing, tokenURI] = await client.readContract({
        address: V1_MARKETPLACE,
        abi: marketplaceABI,
        functionName: 'getListingWithURI',
        args: [TESR_COLLECTION, BigInt(tokenId)],
      });
      console.log(`V1 - TESR #${tokenId}:`);
      console.log(`  seller: ${listing.seller}`);
      console.log(`  price: ${Number(listing.price) / 1e18} G`);
      console.log(`  active: ${listing.active}`);
      console.log('');
    } catch (e) {
      console.log(`V1 - TESR #${tokenId}: ERROR - ${e.message?.slice(0,100)}`);
      console.log('');
    }
  }

  console.log('\n=== Checking V2 Marketplace Listings on Blockchain ===\n');
  
  for (const tokenId of [3, 6, 12, 22]) {
    try {
      const [listing, tokenURI] = await client.readContract({
        address: V2_MARKETPLACE,
        abi: marketplaceABI,
        functionName: 'getListingWithURI',
        args: [TESR_COLLECTION, BigInt(tokenId)],
      });
      console.log(`V2 - TESR #${tokenId}:`);
      console.log(`  seller: ${listing.seller}`);
      console.log(`  price: ${Number(listing.price) / 1e18} G`);
      console.log(`  active: ${listing.active}`);
      console.log('');
    } catch (e) {
      console.log(`V2 - TESR #${tokenId}: ERROR - ${e.message?.slice(0,100)}`);
      console.log('');
    }
  }
}

checkBlockchain().catch(console.error);
