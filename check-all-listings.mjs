import { createPublicClient, http, parseAbiItem, formatEther } from 'viem';

const OPEN_MARKET_ADDRESS = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184';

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

console.log('\n🔍 Checking ALL Listed events from Open Market contract...\n');

try {
  const logs = await publicClient.getLogs({
    address: OPEN_MARKET_ADDRESS,
    event: parseAbiItem('event Listed(uint256 indexed listId, address indexed seller, address indexed token, uint256 tokenId, uint256 pricePerUnit)'),
    fromBlock: 'earliest',
    toBlock: 'latest',
  });

  console.log(`✅ Found ${logs.length} total Listed events\n`);
  
  if (logs.length > 0) {
    console.log('Recent 10 listings:');
    logs.slice(-10).forEach((log, i) => {
      const { listId, seller, token, tokenId, pricePerUnit } = log.args;
      console.log(`\n${i + 1}. List ID: ${listId}`);
      console.log(`   Seller: ${seller}`);
      console.log(`   Collection: ${token}`);
      console.log(`   Token ID: ${tokenId}`);
      console.log(`   Price: ${formatEther(pricePerUnit)} G`);
      console.log(`   Block: ${log.blockNumber}`);
    });
  }
  
  // Check if contract is correct by calling nextListId
  const nextListId = await publicClient.readContract({
    address: OPEN_MARKET_ADDRESS,
    abi: [{
      inputs: [],
      name: "nextListId",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    }],
    functionName: 'nextListId',
  });
  
  console.log(`\n📊 Contract nextListId: ${nextListId}`);
  console.log(`   (Total listings created: ${nextListId})\n`);
} catch (error) {
  console.error('❌ Error:', error.message);
}
