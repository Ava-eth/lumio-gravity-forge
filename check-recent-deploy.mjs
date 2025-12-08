import { createPublicClient, http, parseAbi, decodeEventLog } from 'viem';

const client = createPublicClient({
  chain: { id: 1625, name: 'Gravity', nativeCurrency: { name: 'G', symbol: 'G', decimals: 18 }, rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } } },
  transport: http('https://rpc.gravity.xyz'),
});

const V2_FACTORY = '0xBB2ae18a5c1321B2952e8b0d80f927b9B5a67926';
const USER_WALLET = '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7';

const factoryAbi = parseAbi([
  'event CollectionDeployed(address indexed collection, address indexed owner, string name, string symbol, bool transferable)',
  'function getDeployedCollections() view returns (address[])',
  'function getCollectionCount() view returns (uint256)',
]);

async function check() {
  console.log('=== Checking V2 Factory Collections ===');
  console.log('Factory:', V2_FACTORY);
  console.log('User:', USER_WALLET);
  
  // Get all deployed collections
  try {
    const collections = await client.readContract({
      address: V2_FACTORY,
      abi: factoryAbi,
      functionName: 'getDeployedCollections',
    });
    
    console.log('\n📦 Total deployed collections:', collections.length);
    console.log('Collections:', collections);
    
    // Check recent CollectionDeployed events
    console.log('\n🔍 Checking recent CollectionDeployed events...');
    const logs = await client.getLogs({
      address: V2_FACTORY,
      event: {
        type: 'event',
        name: 'CollectionDeployed',
        inputs: [
          { type: 'address', name: 'collection', indexed: true },
          { type: 'address', name: 'owner', indexed: true },
          { type: 'string', name: 'name' },
          { type: 'string', name: 'symbol' },
          { type: 'bool', name: 'transferable' },
        ],
      },
      fromBlock: BigInt((await client.getBlockNumber()) - BigInt(10000)),
      toBlock: 'latest',
    });
    
    console.log('Found', logs.length, 'CollectionDeployed events');
    
    // Filter by user's wallet
    const userCollections = logs.filter(log => 
      log.args.owner?.toLowerCase() === USER_WALLET.toLowerCase()
    );
    
    console.log('\n👤 Collections deployed by', USER_WALLET + ':');
    userCollections.forEach((log, i) => {
      console.log(`  ${i + 1}. ${log.args.name} (${log.args.symbol})`);
      console.log(`     Address: ${log.args.collection}`);
      console.log(`     Transferable: ${log.args.transferable}`);
      console.log(`     Block: ${log.blockNumber}`);
    });
    
    if (userCollections.length === 0) {
      console.log('  No collections found for this user on V2 Factory');
    }
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

check();
