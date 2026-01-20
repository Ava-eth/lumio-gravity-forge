/**
 * Check and Register Factory V3 in Marketplace V2
 * 
 * This script:
 * 1. Checks what factories are registered in Marketplace V2
 * 2. Checks if Factory V3 is already registered
 * 3. If not, provides the command to add it
 */

import { createPublicClient, http, createWalletClient } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

// Gravity Chain config
const gravityChain = {
  id: 1625,
  name: 'Gravity Alpha Mainnet',
  nativeCurrency: { name: 'G', symbol: 'G', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } },
  blockExplorers: { default: { name: 'Gravity Explorer', url: 'https://explorer.gravity.xyz' } },
};

// Contract addresses
const MARKETPLACE_V2_ADDRESS = '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140';
const FACTORY_V1_ADDRESS = '0xB1d1143d1b693b348c3b60936b27F4B24D68D131';
const FACTORY_V2_ADDRESS = '0xBB2ae18a5c1321B2952e8b0d80f927b9B5a67926';
const FACTORY_V3_ADDRESS = '0x84dC5408d7f500821f5Ef6ca61d9f2bD0912935B';
const V3_COLLECTION = '0x6A18901796289261F76b1c8bDBFE6F85038c5CD5';

// Minimal ABI for what we need
const MARKETPLACE_ABI = [
  {
    inputs: [],
    name: "getFactories",
    outputs: [{ internalType: "address[]", name: "", type: "address[]" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "_factory", type: "address" }],
    name: "addFactory",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "", type: "address" }],
    name: "allowedCollections",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "_collection", type: "address" },
      { internalType: "bool", name: "_allowed", type: "bool" },
    ],
    name: "setCollectionAllowed",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
];

async function main() {
  const client = createPublicClient({
    chain: gravityChain,
    transport: http('https://rpc.gravity.xyz'),
  });

  console.log('='.repeat(60));
  console.log('Factory V3 Registration Check for Marketplace V2');
  console.log('='.repeat(60));

  // 1. Get all registered factories
  console.log('\n📋 Checking registered factories in Marketplace V2...');
  const factories = await client.readContract({
    address: MARKETPLACE_V2_ADDRESS,
    abi: MARKETPLACE_ABI,
    functionName: 'getFactories',
  });

  console.log('\nRegistered Factories:');
  factories.forEach((factory, i) => {
    let label = 'Unknown';
    if (factory.toLowerCase() === FACTORY_V1_ADDRESS.toLowerCase()) label = 'Factory V1';
    else if (factory.toLowerCase() === FACTORY_V2_ADDRESS.toLowerCase()) label = 'Factory V2';
    else if (factory.toLowerCase() === FACTORY_V3_ADDRESS.toLowerCase()) label = 'Factory V3 ✅';
    console.log(`  ${i + 1}. ${factory} (${label})`);
  });

  // 2. Check if Factory V3 is registered
  const isV3Registered = factories.some(f => f.toLowerCase() === FACTORY_V3_ADDRESS.toLowerCase());
  
  console.log('\n' + '='.repeat(60));
  if (isV3Registered) {
    console.log('✅ Factory V3 is REGISTERED in Marketplace V2');
  } else {
    console.log('❌ Factory V3 is NOT REGISTERED in Marketplace V2');
    console.log('\n⚠️  You need to call addFactory() to register Factory V3!');
    console.log('\nTo register Factory V3, run this from your admin wallet:');
    console.log(`\n  Contract: ${MARKETPLACE_V2_ADDRESS}`);
    console.log(`  Function: addFactory("${FACTORY_V3_ADDRESS}")`);
  }

  // 3. Check if V3 collection is allowed
  console.log('\n' + '='.repeat(60));
  console.log('\n🔍 Checking V3 Collection allowance...');
  
  const isCollectionAllowed = await client.readContract({
    address: MARKETPLACE_V2_ADDRESS,
    abi: MARKETPLACE_ABI,
    functionName: 'allowedCollections',
    args: [V3_COLLECTION],
  });

  console.log(`\nV3 Collection: ${V3_COLLECTION}`);
  console.log(`Allowed in Marketplace: ${isCollectionAllowed ? '✅ YES' : '❌ NO'}`);

  if (!isCollectionAllowed) {
    console.log('\n⚠️  The V3 collection is NOT allowed in the marketplace.');
    console.log('   This could be because:');
    console.log('   1. Factory V3 is not registered (run addFactory first)');
    console.log('   2. The collection verification was not completed');
    console.log('   3. setCollectionAllowed was not called during verification');
  }

  console.log('\n' + '='.repeat(60));
}

main().catch(console.error);
