import { createPublicClient, http, parseAbiItem, formatEther } from 'viem';

const OPEN_MARKET_ADDRESS = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184';
const gravityChain = {
  id: 1625,
  name: 'Gravity',
  network: 'gravity',
  nativeCurrency: { name: 'Gravity', symbol: 'G', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://rpc.gravity.xyz'] },
    public: { http: ['https://rpc.gravity.xyz'] },
  },
};

const publicClient = createPublicClient({
  chain: gravityChain,
  transport: http('https://rpc.gravity.xyz'),
});

const galxeAddress = '0x7b64d4cc248fd06b95899a9b74c3ec27cb2d94c0';
const currentBlock = await publicClient.getBlockNumber();

console.log(`🔍 Current block: ${currentBlock}`);
console.log(`📊 Scanning last 2000 blocks for Galxe (${galxeAddress}) events...\n`);

const fromBlock = currentBlock - 2000n;
const toBlock = currentBlock;

// Fetch Listed events
const listedLogs = await publicClient.getLogs({
  address: OPEN_MARKET_ADDRESS,
  event: parseAbiItem('event Listed(address indexed seller, address indexed token, uint256 indexed tokenId, address payToken, uint256 pricePerUnit, uint256 amount, uint256 expiresAt)'),
  fromBlock,
  toBlock,
});

const galxeListedLogs = listedLogs.filter(log => 
  log.args.token?.toLowerCase() === galxeAddress.toLowerCase()
);

console.log(`📝 Found ${galxeListedLogs.length} Listed events for Galxe:\n`);
galxeListedLogs.forEach((log, i) => {
  console.log(`Listed #${i + 1}:`);
  console.log(`  Token ID: ${log.args.tokenId}`);
  console.log(`  Price: ${formatEther(log.args.pricePerUnit)} G`);
  console.log(`  Seller: ${log.args.seller}`);
  console.log(`  Block: ${log.blockNumber}`);
  console.log(`  TxHash: ${log.transactionHash}\n`);
});

// Fetch Canceled events
const canceledLogs = await publicClient.getLogs({
  address: OPEN_MARKET_ADDRESS,
  event: parseAbiItem('event Canceled(address indexed seller, uint256 indexed listId)'),
  fromBlock,
  toBlock,
});

console.log(`\n🗑️ Found ${canceledLogs.length} Canceled events:\n`);
canceledLogs.forEach((log, i) => {
  console.log(`Canceled #${i + 1}:`);
  console.log(`  ListID: ${log.args.listId}`);
  console.log(`  Seller: ${log.args.seller}`);
  console.log(`  Block: ${log.blockNumber}`);
  console.log(`  TxHash: ${log.transactionHash}\n`);
});

// Check which listIds correspond to Galxe NFTs by querying the contract
console.log(`\n🔍 Checking contract for Galxe NFT listIds...\n`);

for (const log of galxeListedLogs) {
  const seller = log.args.seller;
  const token = log.args.token;
  const tokenId = log.args.tokenId;
  
  try {
    // Query sellerListings to find all listIds for this NFT
    const listIds = await publicClient.readContract({
      address: OPEN_MARKET_ADDRESS,
      abi: [{
        inputs: [
          { name: 'seller', type: 'address' },
          { name: 'token', type: 'address' },
          { name: 'tokenId', type: 'uint256' }
        ],
        name: 'sellerListings',
        outputs: [{ name: '', type: 'uint256[]' }],
        stateMutability: 'view',
        type: 'function'
      }],
      functionName: 'sellerListings',
      args: [seller, token, tokenId],
    });
    
    console.log(`Token #${tokenId}:`);
    console.log(`  ListIDs: [${listIds.join(', ')}]`);
    
    // Check each listId's details
    for (const listId of listIds) {
      const listing = await publicClient.readContract({
        address: OPEN_MARKET_ADDRESS,
        abi: [{
          inputs: [{ name: 'listId', type: 'uint256' }],
          name: 'listings',
          outputs: [
            { name: 'seller', type: 'address' },
            { name: 'token', type: 'address' },
            { name: 'tokenId', type: 'uint256' },
            { name: 'payToken', type: 'address' },
            { name: 'pricePerUnit', type: 'uint256' },
            { name: 'amount', type: 'uint256' },
            { name: 'expiresAt', type: 'uint256' },
            { name: 'createdAt', type: 'uint256' },
            { name: 'isERC1155', type: 'bool' },
            { name: 'isPrivate', type: 'bool' },
            { name: 'allowedBuyer', type: 'address' }
          ],
          stateMutability: 'view',
          type: 'function'
        }],
        functionName: 'listings',
        args: [listId],
      });
      
      const isDeleted = listing[0] === '0x0000000000000000000000000000000000000000';
      console.log(`    ListID ${listId}: ${isDeleted ? '❌ DELETED (canceled)' : `✅ ACTIVE (${formatEther(listing[4])} G)`}`);
    }
    console.log('');
  } catch (error) {
    console.error(`  Error querying token #${tokenId}:`, error.message);
  }
}
