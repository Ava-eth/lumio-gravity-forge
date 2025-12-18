import { createPublicClient, http } from 'viem';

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

const LISTING_ABI = [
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

const listId = process.argv[2] || '0';

console.log(`\n🔍 Checking listing ID ${listId} on Open Market contract...`);
console.log(`Contract: ${OPEN_MARKET_ADDRESS}\n`);

try {
  const listing = await publicClient.readContract({
    address: OPEN_MARKET_ADDRESS,
    abi: LISTING_ABI,
    functionName: 'listings',
    args: [BigInt(listId)],
  });

  console.log('📋 Listing Details:');
  console.log(`  Seller: ${listing[0]}`);
  console.log(`  Token (Collection): ${listing[1]}`);
  console.log(`  Token ID: ${listing[2]}`);
  console.log(`  Pay Token: ${listing[3]}`);
  console.log(`  Price Per Unit: ${listing[4]} (${Number(listing[4]) / 1e18} G)`);
  console.log(`  Quantity: ${listing[5]}`);
  console.log(`  Expires At: ${new Date(Number(listing[6]) * 1000).toLocaleString()}`);
  console.log(`  Verified: ${listing[7]}`);
  console.log(`  Is Private: ${listing[8]}`);
  console.log(`  Allowed Buyer: ${listing[9]}`);

  const isZeroAddress = listing[0] === '0x0000000000000000000000000000000000000000';
  const isExpired = Number(listing[6]) * 1000 < Date.now();

  console.log('\n✅ Status:');
  if (isZeroAddress) {
    console.log('  ❌ Listing does not exist (seller is zero address)');
  } else if (isExpired) {
    console.log('  ⚠️  Listing is EXPIRED');
  } else {
    console.log('  ✅ Listing is ACTIVE');
  }

  console.log('\n💡 To cancel, the connected wallet must match the seller address above.\n');
} catch (error) {
  console.error('❌ Error reading listing:', error.message);
}
