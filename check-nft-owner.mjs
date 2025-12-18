import { createPublicClient, http } from 'viem';

const OPEN_MARKET_ADDRESS = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184';
const NFT_COLLECTION = '0xcdc5e510323fec7a6f2301881afd3bd523023aca';
const TOKEN_ID = 272n;

const publicClient = createPublicClient({
  chain: {
    id: 1625,
    name: 'Gravity',
    network: 'gravity',
    nativeCurrency: { name: 'Gravity', symbol: 'G', decimals: 18 },
    rpcUrls: {
      default: { http: ['https://rpc.gravity.xyz'] },
      public: { http: ['https://rpc.gravity.xyz'] },
    },
  },
  transport: http('https://rpc.gravity.xyz'),
});

const ERC721_ABI = [
  {
    inputs: [{ internalType: "uint256", name: "tokenId", type: "uint256" }],
    name: "ownerOf",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
];

console.log('\n🔍 Checking who owns the NFT...\n');
console.log(`Collection: ${NFT_COLLECTION}`);
console.log(`Token ID: ${TOKEN_ID}`);
console.log(`Open Market: ${OPEN_MARKET_ADDRESS}\n`);

try {
  const owner = await publicClient.readContract({
    address: NFT_COLLECTION,
    abi: ERC721_ABI,
    functionName: 'ownerOf',
    args: [TOKEN_ID],
  });

  console.log(`✅ Current owner: ${owner}\n`);
  
  if (owner.toLowerCase() === OPEN_MARKET_ADDRESS.toLowerCase()) {
    console.log('✅ NFT IS HELD BY THE MARKETPLACE CONTRACT!');
    console.log('   This proves the NFT was listed.\n');
    console.log('💡 The listing exists but the database has incorrect list_id.');
    console.log('   Need to find the correct list_id from blockchain to delist.\n');
  } else {
    console.log('❌ NFT is NOT held by the marketplace.');
    console.log('   Current owner is different - NFT might have been sold/delisted already.\n');
  }
} catch (error) {
  console.error('❌ Error:', error.message);
}
