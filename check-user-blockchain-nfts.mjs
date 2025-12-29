import { createPublicClient, http } from 'viem';
import { defineChain } from 'viem';
import 'dotenv/config';

// Gravity Chain definition
const gravity = defineChain({
  id: 1625,
  name: 'Gravity',
  network: 'gravity',
  nativeCurrency: {
    decimals: 18,
    name: 'Gravity',
    symbol: 'G',
  },
  rpcUrls: {
    default: { http: ['https://rpc.gravity.xyz'] },
    public: { http: ['https://rpc.gravity.xyz'] },
  },
});

const publicClient = createPublicClient({
  chain: gravity,
  transport: http('https://rpc.gravity.xyz'),
});

const NFT_COLLECTION_ABI = [
  {
    "inputs": [{"internalType": "address","name": "owner","type": "address"}],
    "name": "balanceOf",
    "outputs": [{"internalType": "uint256","name": "","type": "uint256"}],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "totalSupply",
    "outputs": [{"internalType": "uint256","name": "","type": "uint256"}],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{"internalType": "uint256","name": "tokenId","type": "uint256"}],
    "name": "ownerOf",
    "outputs": [{"internalType": "address","name": "","type": "address"}],
    "stateMutability": "view",
    "type": "function"
  }
];

const TARGET_WALLET = '0x8eb27a7913e5617E6fbeea77ee3d0c5e19e0c1e6';

async function checkUserNFTs(collections) {
  console.log(`\n🔍 Checking blockchain for wallet: ${TARGET_WALLET}\n`);
  
  let totalNFTs = 0;
  const foundNFTs = [];
  
  for (const collection of collections) {
    try {
      console.log(`📦 Checking collection: ${collection.name} (${collection.address})`);
      
      // Check balance
      const balance = await publicClient.readContract({
        address: collection.address,
        abi: NFT_COLLECTION_ABI,
        functionName: 'balanceOf',
        args: [TARGET_WALLET],
      });
      
      if (balance > 0n) {
        console.log(`   ✅ Balance: ${balance}`);
        totalNFTs += Number(balance);
        
        // Get total supply to find which tokens belong to this user
        const totalSupply = await publicClient.readContract({
          address: collection.address,
          abi: NFT_COLLECTION_ABI,
          functionName: 'totalSupply',
        });
        
        console.log(`   🔍 Scanning ${totalSupply} tokens to find owner's NFTs...`);
        
        // Scan all tokens to find which ones belong to this user
        for (let tokenId = 1; tokenId <= Number(totalSupply); tokenId++) {
          try {
            const owner = await publicClient.readContract({
              address: collection.address,
              abi: NFT_COLLECTION_ABI,
              functionName: 'ownerOf',
              args: [BigInt(tokenId)],
            });
            
            if (owner.toLowerCase() === TARGET_WALLET.toLowerCase()) {
              foundNFTs.push({
                collection: collection.name,
                collectionAddress: collection.address,
                tokenId,
              });
              console.log(`      🎯 Found NFT #${tokenId}`);
            }
          } catch (error) {
            // Token might not exist or be burned
          }
        }
      } else {
        console.log(`   ⚪ Balance: 0`);
      }
      
      // Rate limiting
      await new Promise(resolve => setTimeout(resolve, 300));
      
    } catch (error) {
      console.error(`   ❌ Error checking collection: ${error.message}`);
    }
  }
  
  console.log(`\n📊 Summary:`);
  console.log(`   Total NFTs owned: ${totalNFTs}`);
  console.log(`\n🎨 Found NFTs:`);
  
  if (foundNFTs.length === 0) {
    console.log('   ⚪ No NFTs found on blockchain for this wallet');
  } else {
    foundNFTs.forEach(nft => {
      console.log(`   - ${nft.collection} #${nft.tokenId} (${nft.collectionAddress})`);
    });
  }
}

// Test with known collections
const testCollections = [
  // Add known collection addresses here
  { name: 'Test Collection 1', address: '0xYourCollectionAddress1' },
  { name: 'Test Collection 2', address: '0xYourCollectionAddress2' },
];

console.log('🚀 Checking blockchain for user NFTs...');
console.log('💡 Update testCollections array with actual collection addresses\n');

checkUserNFTs(testCollections).catch(console.error);
