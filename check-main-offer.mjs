/**
 * Check the actual offer on Main Marketplace for Fugly #86
 */

import { createPublicClient, http, formatEther, parseAbiItem, decodeEventLog } from 'viem';

const MAIN_MARKETPLACE_ADDRESS = '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140';
const FUGLY_COLLECTION = '0x34018c5538c148166d106fd702526cd255081480';
const TOKEN_ID = 86n;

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

// Main Marketplace ABI for getOffers
const MARKETPLACE_ABI = [
  {
    inputs: [
      { internalType: "address", name: "collection", type: "address" },
      { internalType: "uint256", name: "tokenId", type: "uint256" },
    ],
    name: "getOffers",
    outputs: [
      {
        components: [
          { internalType: "address", name: "collection", type: "address" },
          { internalType: "uint256", name: "tokenId", type: "uint256" },
          { internalType: "address", name: "offeror", type: "address" },
          { internalType: "uint256", name: "offerPrice", type: "uint256" },
          { internalType: "uint256", name: "expiryTime", type: "uint256" },
          { internalType: "bool", name: "active", type: "bool" },
        ],
        internalType: "struct LumioMarketplace.Offer[]",
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
];

async function main() {
  console.log('=== Checking Main Marketplace for Fugly #86 Offers ===\n');
  console.log(`Collection: ${FUGLY_COLLECTION}`);
  console.log(`Token ID: ${TOKEN_ID}\n`);

  // Get offers directly from contract
  const offers = await client.readContract({
    address: MAIN_MARKETPLACE_ADDRESS,
    abi: MARKETPLACE_ABI,
    functionName: 'getOffers',
    args: [FUGLY_COLLECTION, TOKEN_ID],
  });

  console.log(`Found ${offers.length} offer(s) on Main Marketplace:\n`);

  offers.forEach((offer, i) => {
    const expiry = new Date(Number(offer.expiryTime) * 1000);
    const isExpired = expiry < new Date();
    console.log(`Offer ${i}:`);
    console.log(`  Collection: ${offer.collection}`);
    console.log(`  Token ID: ${offer.tokenId}`);
    console.log(`  Offeror: ${offer.offeror}`);
    console.log(`  Price: ${formatEther(offer.offerPrice)} G`);
    console.log(`  Expires: ${expiry.toISOString()} ${isExpired ? '❌ EXPIRED' : '✅ ACTIVE'}`);
    console.log(`  Active: ${offer.active}`);
    console.log('');
  });

  if (offers.length > 0) {
    console.log('=== Summary ===');
    console.log('The offer EXISTS on Main Marketplace (not Open Market)');
    console.log('User can withdraw via Main Marketplace cancelOffer function');
  }
}

main().catch(console.error);
