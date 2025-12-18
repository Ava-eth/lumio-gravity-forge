import { createPublicClient, http, formatEther } from 'viem';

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

const LISTING_ABI = [
  {
    inputs: [],
    name: "nextListId",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    name: "listings",
    outputs: [
      { internalType: "address", name: "seller", type: "address" },
      { internalType: "address", name: "token", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
      { internalType: "address", name: "payToken", type: "address" },
      { internalType: "uint256", name: "pricePerUnit", type: "uint256" },
      { internalType: "uint256", name: "quantity", type: "uint256" },
      { internalType: "uint256", name: "expiresAt", type: "uint256" },
      { internalType: "bool", name: "verified", type: "bool" },
      { internalType: "bool", name: "isPrivate", type: "bool" },
      { internalType: "address", name: "allowedBuyer", type: "address" },
    ],
    stateMutability: "view",
    type: "function",
  },
];

console.log('\n🔍 Scanning ALL listing IDs to find your NFT...\n');

try {
  const nextListId = await publicClient.readContract({
    address: OPEN_MARKET_ADDRESS,
    abi: LISTING_ABI,
    functionName: 'nextListId',
  });

  console.log(`Total listings to scan: ${nextListId}\n`);

  for (let i = 0; i < Number(nextListId); i++) {
    try {
      const listing = await publicClient.readContract({
        address: OPEN_MARKET_ADDRESS,
        abi: LISTING_ABI,
        functionName: 'listings',
        args: [BigInt(i)],
      });

      const [seller, token, tokenId, payToken, pricePerUnit, quantity, expiresAt] = listing;
      
      // Check if this matches your NFT
      if (token.toLowerCase() === NFT_COLLECTION.toLowerCase() && tokenId === TOKEN_ID) {
        console.log(`✅ FOUND IT! List ID: ${i}\n`);
        console.log(`📋 Listing Details:`);
        console.log(`   Seller: ${seller}`);
        console.log(`   Collection: ${token}`);
        console.log(`   Token ID: ${tokenId}`);
        console.log(`   Price: ${formatEther(pricePerUnit)} G`);
        console.log(`   Expires: ${new Date(Number(expiresAt) * 1000).toLocaleString()}`);
        console.log(`   Pay Token: ${payToken}`);
        
        const isActive = seller !== '0x0000000000000000000000000000000000000000' && 
                         Number(expiresAt) * 1000 > Date.now();
        
        if (isActive) {
          console.log(`\n✅ Status: ACTIVE - You can delist with list_id = ${i}`);
        } else {
          console.log(`\n⚠️  Status: INACTIVE (expired or canceled)`);
        }
        
        process.exit(0);
      }
    } catch (err) {
      // Skip corrupted entries
      console.log(`\nSkipping corrupted listing ${i}`);
    }
    
    if (i % 10 === 0) {
      process.stdout.write(`\rScanning... ${i}/${nextListId}`);
    }
  }

  console.log(`\n\n❌ NFT not found in any listing slot\n`);
} catch (error) {
  console.error('\n❌ Error:', error.message);
}
