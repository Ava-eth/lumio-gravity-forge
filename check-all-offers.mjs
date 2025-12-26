/**
 * Check ALL offers on Open Market
 */

import { createPublicClient, http, formatEther, decodeEventLog } from 'viem';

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

// OfferCreated event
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

// Also check Main Marketplace for comparison
const MAIN_MARKETPLACE_ADDRESS = '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140';

const OFFER_MADE_EVENT = {
  anonymous: false,
  inputs: [
    { indexed: true, internalType: "address", name: "collection", type: "address" },
    { indexed: true, internalType: "uint256", name: "tokenId", type: "uint256" },
    { indexed: true, internalType: "address", name: "offeror", type: "address" },
    { indexed: false, internalType: "uint256", name: "offerPrice", type: "uint256" },
    { indexed: false, internalType: "uint256", name: "expiryTime", type: "uint256" },
    { indexed: false, internalType: "uint256", name: "offerIndex", type: "uint256" },
  ],
  name: "OfferMade",
  type: "event",
};

const FUGLY_COLLECTION = '0x34018c5538c148166d106fd702526cd255081480';

async function main() {
  console.log('=== Checking ALL Open Market Offers ===\n');

  // Get all OfferCreated events from Open Market
  const openLogs = await client.getLogs({
    address: OPEN_MARKET_ADDRESS,
    event: OFFER_CREATED_EVENT,
    fromBlock: 0n,
    toBlock: 'latest',
  });

  console.log(`Open Market: Found ${openLogs.length} total offers\n`);
  
  for (const log of openLogs) {
    const { listId, offerId, buyer, amount } = log.args;
    console.log(`ListId ${listId}, OfferId ${offerId}: ${buyer} offered ${formatEther(amount)} G`);
  }

  // Now check Main Marketplace for Fugly offers
  console.log('\n=== Checking Main Marketplace for Fugly Offers ===\n');
  
  const mainLogs = await client.getLogs({
    address: MAIN_MARKETPLACE_ADDRESS,
    event: OFFER_MADE_EVENT,
    args: { collection: FUGLY_COLLECTION },
    fromBlock: 0n,
    toBlock: 'latest',
  });

  console.log(`Main Marketplace: Found ${mainLogs.length} offers for Fugly collection\n`);

  for (const log of mainLogs) {
    const { collection, tokenId, offeror, offerPrice, expiryTime, offerIndex } = log.args;
    const expiry = new Date(Number(expiryTime) * 1000);
    const isExpired = expiry < new Date();
    console.log(`Token #${tokenId}, OfferIndex ${offerIndex}:`);
    console.log(`  Offeror: ${offeror}`);
    console.log(`  Amount: ${formatEther(offerPrice)} G`);
    console.log(`  Expires: ${expiry.toISOString()} ${isExpired ? '❌ EXPIRED' : '✅ ACTIVE'}`);
    console.log(`  Tx: ${log.transactionHash}`);
    console.log('');
  }

  // Also check ALL Main Marketplace offers (recent)
  console.log('\n=== Recent Main Marketplace Offers (all collections) ===\n');
  
  const currentBlock = await client.getBlockNumber();
  const fromBlock = currentBlock - 50000n; // ~1 week of blocks
  
  const allMainLogs = await client.getLogs({
    address: MAIN_MARKETPLACE_ADDRESS,
    event: OFFER_MADE_EVENT,
    fromBlock: fromBlock > 0n ? fromBlock : 0n,
    toBlock: 'latest',
  });

  console.log(`Found ${allMainLogs.length} recent offers on Main Marketplace\n`);
  
  for (const log of allMainLogs.slice(-10)) { // Last 10
    const { collection, tokenId, offeror, offerPrice, expiryTime, offerIndex } = log.args;
    const expiry = new Date(Number(expiryTime) * 1000);
    const isExpired = expiry < new Date();
    console.log(`${collection.slice(0,10)}... #${tokenId}: ${formatEther(offerPrice)} G by ${offeror.slice(0,10)}... ${isExpired ? '❌ EXPIRED' : '✅ ACTIVE'}`);
  }
}

main().catch(console.error);
