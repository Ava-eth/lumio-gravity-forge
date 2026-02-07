/**
 * Check offers for a specific user on-chain
 */

import { createPublicClient, http, parseAbiItem, formatEther } from 'viem';

const WALLET = '0x597b686A21Ea536bF255e11Be0F74aEfC75B7991';

const MARKETPLACE_V2_ADDRESS = '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140';

const gravityChain = {
  id: 1625,
  name: 'Gravity',
  rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } },
};

const publicClient = createPublicClient({
  chain: gravityChain,
  transport: http(gravityChain.rpcUrls.default.http[0]),
});

const MARKETPLACE_ABI = [
  {
    "inputs": [
      { "internalType": "address", "name": "collection", "type": "address" },
      { "internalType": "uint256", "name": "tokenId", "type": "uint256" }
    ],
    "name": "getOffers",
    "outputs": [
      {
        "components": [
          { "internalType": "address", "name": "collection", "type": "address" },
          { "internalType": "uint256", "name": "tokenId", "type": "uint256" },
          { "internalType": "address", "name": "offeror", "type": "address" },
          { "internalType": "uint256", "name": "offerPrice", "type": "uint256" },
          { "internalType": "uint256", "name": "expiryTime", "type": "uint256" },
          { "internalType": "bool", "name": "active", "type": "bool" }
        ],
        "internalType": "struct LumioMarketplace.Offer[]",
        "name": "",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
];

async function main() {
  console.log('🔍 Checking offers for:', WALLET);
  console.log('');

  // Get OfferMade events for this user
  console.log('📋 Fetching OfferMade events from Main Marketplace...');
  const offerEvents = await publicClient.getLogs({
    address: MARKETPLACE_V2_ADDRESS,
    event: parseAbiItem('event OfferMade(address indexed collection, uint256 indexed tokenId, address indexed offeror, uint256 amount, uint256 expiryTime)'),
    args: { offeror: WALLET },
    fromBlock: BigInt(0),
    toBlock: 'latest',
  });

  console.log(`Found ${offerEvents.length} OfferMade events\n`);

  // Group by NFT
  const offersByNFT = new Map();
  for (const event of offerEvents) {
    const collection = event.args.collection.toLowerCase();
    const tokenId = event.args.tokenId.toString();
    const key = `${collection}-${tokenId}`;
    
    if (!offersByNFT.has(key)) {
      offersByNFT.set(key, []);
    }
    offersByNFT.get(key).push(event);
  }

  const now = BigInt(Math.floor(Date.now() / 1000));

  // Check each NFT's current offers on-chain
  for (const [key, events] of offersByNFT) {
    const [collection, tokenIdStr] = key.split('-');
    const tokenId = BigInt(tokenIdStr);

    console.log(`\n═════════════════════════════════════════`);
    console.log(`Collection: ${collection}`);
    console.log(`Token ID: ${tokenIdStr}`);
    console.log(`OfferMade events from this user: ${events.length}`);

    // Get current offers from chain
    try {
      const offers = await publicClient.readContract({
        address: MARKETPLACE_V2_ADDRESS,
        abi: MARKETPLACE_ABI,
        functionName: 'getOffers',
        args: [collection, tokenId],
      });

      console.log(`Total offers on-chain for this NFT: ${offers.length}`);

      // Find user's offers
      let foundUserOffers = false;
      for (let i = 0; i < offers.length; i++) {
        const offer = offers[i];
        if (offer.offeror.toLowerCase() === WALLET.toLowerCase()) {
          foundUserOffers = true;
          const isExpired = now > offer.expiryTime;
          const expiryDate = new Date(Number(offer.expiryTime) * 1000);
          
          console.log(`\n  📌 Offer Index: ${i}`);
          console.log(`     Price: ${formatEther(offer.offerPrice)} G`);
          console.log(`     Active: ${offer.active}`);
          console.log(`     Expiry: ${expiryDate.toISOString()}`);
          console.log(`     Is Expired: ${isExpired}`);
          console.log(`     Can Withdraw: ${offer.active && isExpired}`);
          
          if (!offer.active) {
            console.log(`     ⚠️  INACTIVE - Already canceled or accepted`);
          } else if (isExpired) {
            console.log(`     💰 WITHDRAWABLE - Can cancel to get refund`);
          } else {
            console.log(`     ⏳ PENDING - Offer still active`);
          }
        }
      }

      if (!foundUserOffers) {
        console.log(`  ❌ No offers from this user found in current offers array`);
        console.log(`     This means the offer was already withdrawn/cancelled or accepted`);
      }
        
      // Always check OfferAccepted and OfferCancelled events for this NFT
      console.log(`\n  Checking OfferAccepted events...`);
      const acceptedEvents = await publicClient.getLogs({
        address: MARKETPLACE_V2_ADDRESS,
        event: parseAbiItem('event OfferAccepted(address indexed collection, uint256 indexed tokenId, address indexed seller, address buyer, uint256 amount)'),
        args: { collection: collection, tokenId: tokenId },
        fromBlock: BigInt(0),
        toBlock: 'latest',
      });

      let foundAccepted = false;
      for (const ev of acceptedEvents) {
        if (ev.args.buyer.toLowerCase() === WALLET.toLowerCase()) {
          foundAccepted = true;
          console.log(`     ✅ OFFER ACCEPTED - User's offer was accepted!`);
          console.log(`        Amount: ${formatEther(ev.args.amount)} G`);
          console.log(`        Seller: ${ev.args.seller}`);
          console.log(`        Tx: ${ev.transactionHash}`);
        }
      }
      if (!foundAccepted) {
        console.log(`     No acceptance events for this user's offer`);
      }

      console.log(`\n  Checking OfferCancelled events...`);
      const cancelledEvents = await publicClient.getLogs({
        address: MARKETPLACE_V2_ADDRESS,
        event: parseAbiItem('event OfferCancelled(address indexed collection, uint256 indexed tokenId, address indexed offeror)'),
        args: { collection: collection, tokenId: tokenId },
        fromBlock: BigInt(0),
        toBlock: 'latest',
      });

      let foundCancelled = false;
      for (const ev of cancelledEvents) {
        if (ev.args.offeror.toLowerCase() === WALLET.toLowerCase()) {
          foundCancelled = true;
          console.log(`     ❌ OFFER CANCELLED - User already withdrew this offer`);
          console.log(`        Tx: ${ev.transactionHash}`);
        }
      }
      if (!foundCancelled) {
        console.log(`     No cancellation events for this user's offer`);
      }
      
      // If neither accepted nor cancelled, something unexpected
      if (!foundAccepted && !foundCancelled && !foundUserOffers) {
        console.log(`     ⚠️  WEIRD STATE - Offer not found but no accept/cancel events`);
      }
    } catch (error) {
      console.log(`  Error reading offers: ${error.message}`);
    }
  }

  console.log('\n═════════════════════════════════════════');
  console.log('Done!');
}

main().catch(console.error);
