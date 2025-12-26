/**
 * Check if collection is in getDeployedCollections() from either factory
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
    inputs: [],
    name: "getDeployedCollections",
    outputs: [{ internalType: "address[]", name: "", type: "address[]" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getDeployedCollectionsCount",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
];

async function main() {
  console.log('=== Checking Collection in Factory Lists ===\n');
  console.log(`Target Collection: ${COLLECTION_ADDRESS}\n`);

  // Check V1 Factory
  try {
    const v1Collections = await client.readContract({
      address: FACTORY_V1,
      abi: FACTORY_ABI,
      functionName: 'getDeployedCollections',
    });
    console.log(`V1 Factory has ${v1Collections.length} collections`);
    const isInV1 = v1Collections.some(addr => addr.toLowerCase() === COLLECTION_ADDRESS.toLowerCase());
    console.log(`Collection in V1: ${isInV1}`);
    if (isInV1) {
      console.log('  ✅ FOUND in V1 Factory!');
    }
  } catch (e) {
    console.log('V1 getDeployedCollections failed:', e.shortMessage || e.message);
  }

  console.log('');

  // Check V2 Factory
  try {
    const v2Collections = await client.readContract({
      address: FACTORY_V2,
      abi: FACTORY_ABI,
      functionName: 'getDeployedCollections',
    });
    console.log(`V2 Factory has ${v2Collections.length} collections`);
    const isInV2 = v2Collections.some(addr => addr.toLowerCase() === COLLECTION_ADDRESS.toLowerCase());
    console.log(`Collection in V2: ${isInV2}`);
    if (isInV2) {
      console.log('  ✅ FOUND in V2 Factory!');
    }
  } catch (e) {
    console.log('V2 getDeployedCollections failed:', e.shortMessage || e.message);
  }
}

main().catch(console.error);
