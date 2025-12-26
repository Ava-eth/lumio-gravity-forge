/**
 * Check if collection is from Lumio Factory using collections mapping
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

// Try different ABI functions
const FACTORY_ABI = [
  {
    inputs: [{ internalType: "address", name: "", type: "address" }],
    name: "collections",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "collection", type: "address" }],
    name: "isFromFactory",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
];

async function main() {
  console.log('=== Checking Collection Factory Status ===\n');
  console.log(`Collection: ${COLLECTION_ADDRESS}\n`);

  // Check V1 Factory - collections mapping
  try {
    const isFromV1 = await client.readContract({
      address: FACTORY_V1,
      abi: FACTORY_ABI,
      functionName: 'collections',
      args: [COLLECTION_ADDRESS],
    });
    console.log(`V1 Factory - collections[${COLLECTION_ADDRESS}]: ${isFromV1}`);
  } catch (e) {
    console.log('V1 collections mapping failed:', e.shortMessage);
  }

  // Check V2 Factory - collections mapping
  try {
    const isFromV2 = await client.readContract({
      address: FACTORY_V2,
      abi: FACTORY_ABI,
      functionName: 'collections',
      args: [COLLECTION_ADDRESS],
    });
    console.log(`V2 Factory - collections[${COLLECTION_ADDRESS}]: ${isFromV2}`);
  } catch (e) {
    console.log('V2 collections mapping failed:', e.shortMessage);
  }

  // Check V1 Factory - isFromFactory
  try {
    const isFromV1 = await client.readContract({
      address: FACTORY_V1,
      abi: FACTORY_ABI,
      functionName: 'isFromFactory',
      args: [COLLECTION_ADDRESS],
    });
    console.log(`V1 Factory - isFromFactory: ${isFromV1}`);
  } catch (e) {
    console.log('V1 isFromFactory failed:', e.shortMessage);
  }

  // Check V2 Factory - isFromFactory
  try {
    const isFromV2 = await client.readContract({
      address: FACTORY_V2,
      abi: FACTORY_ABI,
      functionName: 'isFromFactory',
      args: [COLLECTION_ADDRESS],
    });
    console.log(`V2 Factory - isFromFactory: ${isFromV2}`);
  } catch (e) {
    console.log('V2 isFromFactory failed:', e.shortMessage);
  }
}

main().catch(console.error);
