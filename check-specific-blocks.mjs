import { createPublicClient, http, parseAbiItem } from 'viem';

const publicClient = createPublicClient({
  chain: {
    id: 1625,
    name: 'Gravity',
    nativeCurrency: { name: 'Gravity', symbol: 'G', decimals: 18 },
    rpcUrls: {
      default: { http: ['https://rpc.gravity.xyz'] },
      public: { http: ['https://rpc.gravity.xyz'] },
    },
  },
  transport: http('https://rpc.gravity.xyz'),
});

const OPEN_MARKET = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184';

async function checkBlocks() {
  console.log('\n�� Checking specific blocks for Bought events...\n');
  
  const blocks = [111776272n, 111776933n];
  
  for (const block of blocks) {
    console.log(`\n📦 Block ${block}:`);
    
    try {
      const logs = await publicClient.getLogs({
        address: OPEN_MARKET,
        event: parseAbiItem('event Bought(address indexed buyer, address indexed seller, address indexed token, uint256 tokenId, address payToken, uint256 totalPrice, uint256 quantity)'),
        fromBlock: block,
        toBlock: block,
      });
      
      console.log(`   Found ${logs.length} Bought event(s)`);
      
      logs.forEach((log, i) => {
        console.log(`\n   Event #${i + 1}:`);
        console.log(`   - Buyer: ${log.args.buyer}`);
        console.log(`   - Seller: ${log.args.seller}`);
        console.log(`   - Token: ${log.args.token}`);
        console.log(`   - TokenId: ${log.args.tokenId}`);
        console.log(`   - TotalPrice: ${log.args.totalPrice}`);
        console.log(`   - TxHash: ${log.transactionHash}`);
      });
      
    } catch (error) {
      console.error(`   ❌ Error: ${error.message}`);
    }
  }
}

checkBlocks().catch(console.error);
