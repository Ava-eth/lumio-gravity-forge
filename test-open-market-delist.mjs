import { createPublicClient, http } from 'viem';

const OPEN_MARKET_ADDRESS = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184';
const OPEN_MARKET_ABI = [
  {
    inputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    name: 'listings',
    outputs: [
      { internalType: 'address payable', name: 'seller', type: 'address' },
      { internalType: 'address', name: 'token', type: 'address' },
      { internalType: 'uint256', name: 'tokenId', type: 'uint256' },
      { internalType: 'address', name: 'payToken', type: 'address' },
      { internalType: 'uint256', name: 'pricePerUnit', type: 'uint256' },
      { internalType: 'uint256', name: 'amount', type: 'uint256' },
      { internalType: 'uint256', name: 'expiresAt', type: 'uint256' },
      { internalType: 'uint256', name: 'createdAt', type: 'uint256' },
      { internalType: 'bool', name: 'isERC1155', type: 'bool' },
      { internalType: 'bool', name: 'isPrivate', type: 'bool' },
      { internalType: 'address', name: 'allowedBuyer', type: 'address' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'nextListId',
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
];

const gravityChain = {
  id: 1625,
  name: 'Gravity',
  nativeCurrency: { name: 'G', symbol: 'G', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } },
};

async function test() {
  const client = createPublicClient({
    chain: gravityChain,
    transport: http('https://rpc.gravity.xyz'),
  });

  console.log('='.repeat(60));
  console.log('Testing Open Market Contract Listing Data Access');
  console.log('='.repeat(60));
  console.log('Contract:', OPEN_MARKET_ADDRESS);
  console.log('');
  
  // Get next list ID to know how many listings exist
  const nextListId = await client.readContract({
    address: OPEN_MARKET_ADDRESS,
    abi: OPEN_MARKET_ABI,
    functionName: 'nextListId',
  });
  console.log('Total Listings Created:', nextListId.toString());
  
  // Check last few listings
  const checkCount = Math.min(5, Number(nextListId));
  console.log('\nChecking last', checkCount, 'listings...\n');
  console.log('-'.repeat(60));
  
  for (let i = Number(nextListId) - checkCount; i < Number(nextListId); i++) {
    try {
      const listing = await client.readContract({
        address: OPEN_MARKET_ADDRESS,
        abi: OPEN_MARKET_ABI,
        functionName: 'listings',
        args: [BigInt(i)],
      });
      
      // Viem returns array for struct - THIS IS THE FIX
      const seller = listing[0];
      const token = listing[1];         // collection address (was incorrectly using listing.nftAddress)
      const tokenId = listing[2];       // token ID (was incorrectly using listing.tokenId as object property)
      const pricePerUnit = listing[4];
      const expiresAt = listing[6];
      
      const isActive = seller !== '0x0000000000000000000000000000000000000000' && pricePerUnit > 0n;
      const isExpired = Number(expiresAt) * 1000 < Date.now();
      
      console.log(`List ID: ${i}`);
      console.log(`  seller:     ${seller}`);
      console.log(`  token:      ${token}`);
      console.log(`  tokenId:    ${tokenId.toString()}`);
      console.log(`  price:      ${(Number(pricePerUnit) / 1e18).toFixed(4)} G`);
      console.log(`  expiresAt:  ${new Date(Number(expiresAt) * 1000).toISOString()}`);
      console.log(`  Status:     ${!isActive ? '❌ CANCELED/SOLD' : isExpired ? '⏰ EXPIRED' : '✅ ACTIVE'}`);
      console.log('');
    } catch (err) {
      console.log(`List ID ${i} - Error: ${err.message}\n`);
    }
  }
  
  console.log('='.repeat(60));
  console.log('✅ Test Complete!');
  console.log('');
  console.log('The fix correctly accesses listing struct by array index:');
  console.log('  - listing[0] = seller');
  console.log('  - listing[1] = token (collection address)  ← WAS BROKEN: listing.nftAddress');
  console.log('  - listing[2] = tokenId                     ← WAS BROKEN: listing.tokenId');
  console.log('  - listing[4] = pricePerUnit');
  console.log('='.repeat(60));
}

test().catch(console.error);
