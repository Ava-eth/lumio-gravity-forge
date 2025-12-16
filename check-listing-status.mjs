// Check if NFT is actually listed on blockchain vs database
import { createPublicClient, http } from 'viem';

const MARKETPLACE_V2 = '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140';
const NFT_CONTRACT = '0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de';
const TOKEN_ID = 4n;

const client = createPublicClient({
  transport: http('https://rpc.gravity.xyz'),
});

// Marketplace V2 ABI (just the listings function)
const MARKETPLACE_ABI = [
  {
    inputs: [
      { name: 'collection', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
    ],
    name: 'listings',
    outputs: [
      { name: 'seller', type: 'address' },
      { name: 'price', type: 'uint256' },
      { name: 'isPrivate', type: 'bool' },
      { name: 'allowedBuyer', type: 'address' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
];

// ERC721 ownerOf
const ERC721_ABI = [
  {
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    name: 'ownerOf',
    outputs: [{ name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
];

async function check() {
  console.log(`\n🔍 Checking NFT ${NFT_CONTRACT} token ${TOKEN_ID}\n`);

  // Check current owner
  const owner = await client.readContract({
    address: NFT_CONTRACT,
    abi: ERC721_ABI,
    functionName: 'ownerOf',
    args: [TOKEN_ID],
  });
  console.log('📍 Current owner:', owner);
  console.log('   Is marketplace V2?', owner.toLowerCase() === MARKETPLACE_V2.toLowerCase());

  // Check listing on marketplace
  const listing = await client.readContract({
    address: MARKETPLACE_V2,
    abi: MARKETPLACE_ABI,
    functionName: 'listings',
    args: [NFT_CONTRACT, TOKEN_ID],
  });
  console.log('\n📋 Marketplace listing:');
  console.log('   seller:', listing[0]);
  console.log('   price:', listing[1].toString(), 'wei', `(${Number(listing[1]) / 1e18} G)`);
  console.log('   isPrivate:', listing[2]);
  console.log('   allowedBuyer:', listing[3]);
  
  const isListed = listing[0] !== '0x0000000000000000000000000000000000000000';
  console.log('\n✅ NFT is LISTED:', isListed);
  
  if (isListed) {
    console.log('   ACTUAL SELLER:', listing[0]);
  }
}

check().catch(console.error);
