/**
 * Check blockchain for any offers from specific user
 */

import { createPublicClient, http, formatEther, parseAbiItem } from 'viem';

const USER_ADDRESS = '0xc3b4c774080e9133fc2829894def07f66999e7f7';
const OPEN_MARKET_ADDRESS = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184';
const MAIN_MARKETPLACE_ADDRESS = '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140';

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

async function main() {
  console.log('=== Checking Blockchain for Offers from User ===\n');
  console.log(`User: ${USER_ADDRESS}\n`);

  // Check Open Market OfferCreated events from this user
  console.log('--- Open Market (OfferCreated) ---');
  const openLogs = await client.getLogs({
    address: OPEN_MARKET_ADDRESS,
    event: parseAbiItem("event OfferCreated(uint256 indexed listId, uint256 indexed offerId, address indexed buyer, uint256 amount, address payToken, uint256 quantity)"),
    args: { buyer: USER_ADDRESS },
    fromBlock: 0n,
    toBlock: 'latest',
  });
  
  console.log(`Found ${openLogs.length} Open Market offers from this user`);
  openLogs.forEach(log => {
    console.log(`  ListId ${log.args.listId}, Amount: ${formatEther(log.args.amount)} G`);
  });

  // Check Main Marketplace OfferMade events from this user
  console.log('\n--- Main Marketplace (OfferMade) ---');
  const mainLogs = await client.getLogs({
    address: MAIN_MARKETPLACE_ADDRESS,
    event: parseAbiItem("event OfferMade(address indexed collection, uint256 indexed tokenId, address indexed offeror, uint256 offerPrice, uint256 expiryTime, uint256 offerIndex)"),
    args: { offeror: USER_ADDRESS },
    fromBlock: 0n,
    toBlock: 'latest',
  });
  
  console.log(`Found ${mainLogs.length} Main Marketplace offers from this user`);
  mainLogs.forEach(log => {
    console.log(`  Collection ${log.args.collection?.slice(0,10)}... #${log.args.tokenId}, Amount: ${formatEther(log.args.offerPrice)} G`);
  });

  // Check pending withdrawals for this user
  console.log('\n--- Pending Withdrawals ---');
  
  const OPEN_MARKET_ABI = [
    {
      inputs: [{ internalType: "address", name: "", type: "address" }],
      name: "pendingWithdrawals",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function",
    },
  ];

  const pending = await client.readContract({
    address: OPEN_MARKET_ADDRESS,
    abi: OPEN_MARKET_ABI,
    functionName: 'pendingWithdrawals',
    args: [USER_ADDRESS],
  });
  
  console.log(`Open Market pending: ${formatEther(pending)} G`);

  console.log('\n=== Summary ===');
  if (openLogs.length === 0 && mainLogs.length === 0) {
    console.log('❌ NO offers found on-chain from this user');
    console.log('The database record may be from a failed/cancelled transaction');
  } else {
    console.log('✅ Offers found on-chain');
  }
}

main().catch(console.error);
