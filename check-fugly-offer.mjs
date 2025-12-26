/**
 * Check Fugly #86 offer status and pending withdrawals
 */

import { createPublicClient, http, formatEther } from 'viem';

const FUGLY_COLLECTION = '0x34018c5538c148166d106fd702526cd255081480';
const TOKEN_ID = 86n;

const OPEN_MARKET_ADDRESS = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184';

const gravityChain = {
  id: 1625,
  name: 'Gravity',
  nativeCurrency: { decimals: 18, name: 'G', symbol: 'G' },
  rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } },
};

const client = createPublicClient({
  chain: gravityChain,
  transport: http('https://rpc.gravity.xyz'),
});

// Open Market ABI (relevant parts)
const OPEN_MARKET_ABI = [
  {
    inputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    name: "listings",
    outputs: [
      { internalType: "address payable", name: "seller", type: "address" },
      { internalType: "address", name: "token", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
      { internalType: "address", name: "payToken", type: "address" },
      { internalType: "uint256", name: "pricePerUnit", type: "uint256" },
      { internalType: "uint256", name: "amount", type: "uint256" },
      { internalType: "uint256", name: "expiresAt", type: "uint256" },
      { internalType: "uint256", name: "createdAt", type: "uint256" },
      { internalType: "bool", name: "isERC1155", type: "bool" },
      { internalType: "bool", name: "isPrivate", type: "bool" },
      { internalType: "address", name: "allowedBuyer", type: "address" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "nextListId",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "", type: "address" }],
    name: "pendingWithdrawals",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
];

// OfferCreated event signature
const OFFER_CREATED_EVENT = {
  anonymous: false,
  inputs: [
    { indexed: true, internalType: "uint256", name: "listId", type: "uint256" },
    { indexed: true, internalType: "uint256", name: "offerId", type: "uint256" },
    { indexed: true, internalType: "address", name: "buyer", type: "address" },
    { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
    { indexed: false, internalType: "address", name: "payToken", type: "address" },
    { indexed: false, internalType: "uint256", name: "quantity", type: "uint256" },
  ],
  name: "OfferCreated",
  type: "event",
};

async function main() {
  console.log('=== Checking Fugly #86 Offer Status ===\n');
  console.log(`Collection: ${FUGLY_COLLECTION}`);
  console.log(`Token ID: ${TOKEN_ID}\n`);

  // Get next list ID to know the range
  const nextListId = await client.readContract({
    address: OPEN_MARKET_ADDRESS,
    abi: OPEN_MARKET_ABI,
    functionName: 'nextListId',
  });
  console.log(`Total listings created: ${nextListId}\n`);

  // Find the listing for Fugly #86
  console.log('Searching for Fugly #86 listing...');
  let fuglyListId = null;
  let fuglyListing = null;

  // Search recent listings (last 100)
  const startId = Math.max(1, Number(nextListId) - 100);
  for (let i = startId; i < Number(nextListId); i++) {
    try {
      const listing = await client.readContract({
        address: OPEN_MARKET_ADDRESS,
        abi: OPEN_MARKET_ABI,
        functionName: 'listings',
        args: [BigInt(i)],
      });
      
      if (listing[1].toLowerCase() === FUGLY_COLLECTION.toLowerCase() && 
          listing[2] === TOKEN_ID) {
        fuglyListId = i;
        fuglyListing = listing;
        console.log(`\n✅ Found Fugly #86 at listId: ${i}`);
        break;
      }
    } catch (e) {
      // Skip errors
    }
  }

  if (!fuglyListing) {
    console.log('❌ Fugly #86 listing not found in recent listings');
    return;
  }

  console.log('\n=== Listing Details ===');
  console.log(`Seller: ${fuglyListing[0]}`);
  console.log(`Collection: ${fuglyListing[1]}`);
  console.log(`Token ID: ${fuglyListing[2]}`);
  console.log(`Price: ${formatEther(fuglyListing[4])} G`);
  console.log(`Expires At: ${new Date(Number(fuglyListing[6]) * 1000).toISOString()}`);
  console.log(`Created At: ${new Date(Number(fuglyListing[7]) * 1000).toISOString()}`);

  // Now get OfferCreated events for this listId
  console.log('\n=== Searching for Offers ===');
  
  const logs = await client.getLogs({
    address: OPEN_MARKET_ADDRESS,
    event: OFFER_CREATED_EVENT,
    args: { listId: BigInt(fuglyListId) },
    fromBlock: 0n,
    toBlock: 'latest',
  });

  console.log(`Found ${logs.length} offer(s) on this listing\n`);

  const offerors = new Set();

  for (const log of logs) {
    const { listId, offerId, buyer, amount, payToken, quantity } = log.args;
    console.log(`Offer #${offerId}:`);
    console.log(`  Offeror: ${buyer}`);
    console.log(`  Amount: ${formatEther(amount)} G`);
    console.log(`  Tx: ${log.transactionHash}`);
    console.log('');
    offerors.add(buyer);
  }

  // Check pending withdrawals for each offeror
  console.log('=== Pending Withdrawals ===');
  for (const offeror of offerors) {
    const pending = await client.readContract({
      address: OPEN_MARKET_ADDRESS,
      abi: OPEN_MARKET_ABI,
      functionName: 'pendingWithdrawals',
      args: [offeror],
    });
    console.log(`${offeror}: ${formatEther(pending)} G`);
  }

  console.log('\n=== Summary ===');
  console.log('If pendingWithdrawals > 0, user can go to Profile → Offers → "Withdraw All"');
  console.log('If pendingWithdrawals = 0, offer may still be active or already withdrawn');
}

main().catch(console.error);
