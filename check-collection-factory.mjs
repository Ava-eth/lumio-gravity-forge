/**
 * Check if collection is from Lumio Factory
 */

import { createPublicClient, http } from 'viem';

const COLLECTION_ADDRESS = '0x4e431108a4ed27c0f16143b57e6d7e422b6b9f27';

// Factory addresses
const FACTORY_V1 = '0xB1d1143d1b693b348c3b60936b27F4B24D68D131';
const FACTORY_V2 = '0xBB2ae18a5c1321B2952e8b0d80f927b9B5a67926';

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

const FACTORY_ABI = [
  {
    inputs: [{ internalType: "address", name: "", type: "address" }],
    name: "isCollectionFromFactory",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
];

async function main() {
  console.log('=== Checking Collection Factory Status ===\n');
  console.log(`Collection: ${COLLECTION_ADDRESS}\n`);

  // Check V1 Factory
  const isFromV1 = await client.readContract({
    address: FACTORY_V1,
    abi: FACTORY_ABI,
    functionName: 'isCollectionFromFactory',
    args: [COLLECTION_ADDRESS],
  });
  console.log(`Is from Factory V1 (${FACTORY_V1}): ${isFromV1}`);

  // Check V2 Factory
  const isFromV2 = await client.readContract({
    address: FACTORY_V2,
    abi: FACTORY_ABI,
    functionName: 'isCollectionFromFactory',
    args: [COLLECTION_ADDRESS],
  });
  console.log(`Is from Factory V2 (${FACTORY_V2}): ${isFromV2}`);

  console.log('\n=== Summary ===');
  if (isFromV1 || isFromV2) {
    console.log('✅ This IS a Lumio Factory collection');
    console.log(`   Factory: ${isFromV1 ? 'V1' : 'V2'}`);
  } else {
    console.log('❌ This is NOT a Lumio Factory collection');
  }
}

main().catch(console.error);
