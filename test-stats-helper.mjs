import { createPublicClient, http, formatEther } from 'viem';

const gravityChain = {
  id: 1625,
  name: 'Gravity Alpha Mainnet',
  rpcUrls: {
    default: { http: ['https://rpc.gravity.xyz'] },
  },
};

const STATS_HELPER_ADDRESS = '0x59fa25258B7b45F6aE320a33c9E421A81EeD5444';
const OPEN_MARKETPLACE_ADDRESS = '0xaC2e502798273A829F94b04a51C9fB1BA577f00C';

const client = createPublicClient({
  chain: gravityChain,
  transport: http(),
});

// Test the stats helper
async function testStatsHelper() {
  console.log('🔍 Testing CollectionStatsHelper...\n');
  
  try {
    // Get all collections
    const collections = await client.readContract({
      address: STATS_HELPER_ADDRESS,
      abi: [
        {
          name: 'getAllCollections',
          type: 'function',
          stateMutability: 'view',
          inputs: [],
          outputs: [{ type: 'address[]' }],
        },
      ],
      functionName: 'getAllCollections',
    });
    
    console.log(`📦 Found ${collections.length} collections:`);
    collections.forEach((addr, i) => console.log(`  ${i + 1}. ${addr}`));
    console.log('');
    
    if (collections.length === 0) {
      console.log('⚠️  No collections found!');
      return;
    }
    
    // Test first collection
    const testCollection = collections[0];
    console.log(`\n🧪 Testing collection: ${testCollection}\n`);
    
    // Get marketplace stats
    const marketplaceStats = await client.readContract({
      address: STATS_HELPER_ADDRESS,
      abi: [
        {
          name: 'getMarketplaceStats',
          type: 'function',
          stateMutability: 'view',
          inputs: [{ name: 'collection', type: 'address' }],
          outputs: [
            { name: 'floorPrice', type: 'uint256' },
            { name: 'listedCount', type: 'uint256' },
            { name: 'auctionCount', type: 'uint256' },
          ],
        },
      ],
      functionName: 'getMarketplaceStats',
      args: [testCollection],
    });
    
    console.log('📊 Marketplace Stats from Helper:');
    console.log(`  Floor Price: ${formatEther(marketplaceStats[0])} G`);
    console.log(`  Listed Count: ${marketplaceStats[1]}`);
    console.log(`  Auction Count: ${marketplaceStats[2]}`);
    console.log('');
    
    // Now check the Open Marketplace directly
    console.log('🔍 Checking Open Marketplace directly...\n');
    
    const nextListId = await client.readContract({
      address: OPEN_MARKETPLACE_ADDRESS,
      abi: [
        {
          name: 'nextListId',
          type: 'function',
          stateMutability: 'view',
          inputs: [],
          outputs: [{ type: 'uint256' }],
        },
      ],
      functionName: 'nextListId',
    });
    
    console.log(`📝 Total listing IDs created: ${nextListId}`);
    console.log('Checking first 10 listings...\n');
    
    let activeCount = 0;
    const now = Math.floor(Date.now() / 1000);
    
    for (let i = 0; i < Math.min(Number(nextListId), 10); i++) {
      try {
        const listing = await client.readContract({
          address: OPEN_MARKETPLACE_ADDRESS,
          abi: [
            {
              name: 'listings',
              type: 'function',
              stateMutability: 'view',
              inputs: [{ type: 'uint256' }],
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
                { name: 'allowedBuyer', type: 'address' },
              ],
            },
          ],
          functionName: 'listings',
          args: [BigInt(i)],
        });
        
        const [seller, token, tokenId, payToken, pricePerUnit, amount, expiresAt] = listing;
        const isActive = amount > 0n && expiresAt > now && seller !== '0x0000000000000000000000000000000000000000';
        
        console.log(`Listing ${i}:`);
        console.log(`  Seller: ${seller}`);
        console.log(`  Token: ${token}`);
        console.log(`  Token ID: ${tokenId}`);
        console.log(`  Price: ${formatEther(pricePerUnit)} G`);
        console.log(`  Amount: ${amount}`);
        console.log(`  Expires: ${new Date(Number(expiresAt) * 1000).toLocaleString()}`);
        console.log(`  Active: ${isActive ? '✅' : '❌'}`);
        console.log('');
        
        if (isActive && token.toLowerCase() === testCollection.toLowerCase()) {
          activeCount++;
        }
      } catch (err) {
        console.log(`Listing ${i}: Error reading - ${err.message}`);
      }
    }
    
    console.log(`\n🎯 Active listings for ${testCollection}: ${activeCount}`);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
  }
}

testStatsHelper();
