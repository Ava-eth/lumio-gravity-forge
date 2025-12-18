import { createPublicClient, http, parseAbiItem } from 'viem';

const OPEN_MARKET_ADDRESS = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184';
const NFT_ADDRESS = '0xcdc5e510323fec7a6f2301881afd3bd523023aca';
const TOKEN_ID = 272n;
const SELLER = '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7';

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

console.log('\n🔍 Finding listing ID for NFT:');
console.log(`  Collection: ${NFT_ADDRESS}`);
console.log(`  Token ID: ${TOKEN_ID}`);
console.log(`  Your Wallet: ${SELLER}\n`);

try {
  // Get Listed events for this NFT
  const logs = await publicClient.getLogs({
    address: OPEN_MARKET_ADDRESS,
    event: parseAbiItem('event Listed(uint256 indexed listId, address indexed seller, address indexed token, uint256 tokenId, uint256 pricePerUnit)'),
    fromBlock: 50000000n, // Starting from earlier blocks
    toBlock: 'latest',
  });

  console.log(`✅ Found ${logs.length} Listed events\n`);

  const matchingListings = logs.filter(log => {
    const { seller, token, tokenId } = log.args;
    return (
      seller?.toLowerCase() === SELLER.toLowerCase() &&
      token?.toLowerCase() === NFT_ADDRESS.toLowerCase() &&
      tokenId === TOKEN_ID
    );
  });

  if (matchingListings.length === 0) {
    console.log('❌ No matching listings found for this NFT');
  } else {
    console.log(`✅ Found ${matchingListings.length} matching listing(s):\n`);
    
    for (const log of matchingListings) {
      const { listId, pricePerUnit } = log.args;
      console.log(`📋 Listing ID: ${listId}`);
      console.log(`   Price: ${Number(pricePerUnit) / 1e18} G`);
      console.log(`   Block: ${log.blockNumber}`);
      console.log(`   Tx Hash: ${log.transactionHash}\n`);
    }
    
    // Check if the listing is still active on-chain
    const latestListId = matchingListings[matchingListings.length - 1].args.listId;
    console.log(`\n🔍 Checking if listing ${latestListId} is still active...`);
    
    const listing = await publicClient.readContract({
      address: OPEN_MARKET_ADDRESS,
      abi: [{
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
      }],
      functionName: 'listings',
      args: [latestListId],
    });
    
    const isActive = listing[0]?.toLowerCase() === SELLER.toLowerCase() && 
                     Number(listing[6]) * 1000 > Date.now();
    
    if (isActive) {
      console.log(`✅ Listing ${latestListId} is ACTIVE and can be canceled!\n`);
      console.log(`💡 Update the database with: list_id = ${latestListId}`);
    } else if (listing[0] === '0x0000000000000000000000000000000000000000') {
      console.log(`❌ Listing ${latestListId} has been canceled or sold\n`);
    } else {
      console.log(`⚠️  Listing ${latestListId} is expired or inactive\n`);
    }
  }
} catch (error) {
  console.error('❌ Error:', error.message);
}
