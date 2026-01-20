/**
 * Debug V3 Collection Phase Data
 */

import { createPublicClient, http } from 'viem';

// Gravity Chain config
const gravityChain = {
  id: 1625,
  name: 'Gravity Alpha Mainnet',
  nativeCurrency: { name: 'G', symbol: 'G', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } },
};

const V3_COLLECTION = '0x6A18901796289261F76b1c8bDBFE6F85038c5CD5';

// V3 Collection ABI - minimal for testing
const V3_ABI = [
  {
    inputs: [],
    name: "getPhaseCount",
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "mintingPaused",
    outputs: [{ type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "globalMaxPerWallet",
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getAllPhases",
    outputs: [
      {
        components: [
          { name: "name", type: "string" },
          { name: "price", type: "uint256" },
          { name: "maxPerWallet", type: "uint256" },
          { name: "maxSupply", type: "uint256" },
          { name: "startTime", type: "uint256" },
          { name: "endTime", type: "uint256" },
          { name: "requiresAllowlist", type: "bool" },
          { name: "active", type: "bool" },
          { name: "minted", type: "uint256" },
        ],
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ type: "uint256" }],
    name: "getPhase",
    outputs: [
      {
        components: [
          { name: "name", type: "string" },
          { name: "price", type: "uint256" },
          { name: "maxPerWallet", type: "uint256" },
          { name: "maxSupply", type: "uint256" },
          { name: "startTime", type: "uint256" },
          { name: "endTime", type: "uint256" },
          { name: "requiresAllowlist", type: "bool" },
          { name: "active", type: "bool" },
          { name: "minted", type: "uint256" },
        ],
        type: "tuple",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { type: "address", name: "_user" },
      { type: "uint256", name: "_amount" },
    ],
    name: "getEligiblePhases",
    outputs: [
      { type: "uint256[]", name: "phaseIds" },
      { type: "string[]", name: "names" },
      { type: "uint256[]", name: "prices" },
      { type: "uint256[]", name: "remainingAmounts" },
    ],
    stateMutability: "view",
    type: "function",
  },
];

async function main() {
  const client = createPublicClient({
    chain: gravityChain,
    transport: http('https://rpc.gravity.xyz'),
  });

  console.log('='.repeat(60));
  console.log('V3 Collection Phase Debug');
  console.log('Collection:', V3_COLLECTION);
  console.log('='.repeat(60));

  try {
    // 1. Check phaseCount
    console.log('\n📊 Checking getPhaseCount...');
    const phaseCount = await client.readContract({
      address: V3_COLLECTION,
      abi: V3_ABI,
      functionName: 'getPhaseCount',
    });
    console.log('  getPhaseCount:', phaseCount.toString());

    // 2. Check mintingPaused
    console.log('\n🔒 Checking mintingPaused...');
    const paused = await client.readContract({
      address: V3_COLLECTION,
      abi: V3_ABI,
      functionName: 'mintingPaused',
    });
    console.log('  mintingPaused:', paused);

    // 3. Check globalMaxPerWallet
    console.log('\n👥 Checking globalMaxPerWallet...');
    const globalMax = await client.readContract({
      address: V3_COLLECTION,
      abi: V3_ABI,
      functionName: 'globalMaxPerWallet',
    });
    console.log('  globalMaxPerWallet:', globalMax.toString());

    // 4. Try getAllPhases
    console.log('\n📋 Checking getAllPhases...');
    try {
      const allPhases = await client.readContract({
        address: V3_COLLECTION,
        abi: V3_ABI,
        functionName: 'getAllPhases',
      });
      console.log('  Total phases from getAllPhases:', allPhases.length);
      allPhases.forEach((phase, i) => {
        console.log(`\n  Phase ${i}:`);
        console.log(`    Name: ${phase.name}`);
        console.log(`    Price: ${phase.price.toString()} wei (${Number(phase.price) / 1e18} G)`);
        console.log(`    Max/Wallet: ${phase.maxPerWallet.toString()}`);
        console.log(`    Max Supply: ${phase.maxSupply.toString()}`);
        console.log(`    Active: ${phase.active}`);
        console.log(`    Requires Allowlist: ${phase.requiresAllowlist}`);
        console.log(`    Minted: ${phase.minted.toString()}`);
      });
    } catch (e) {
      console.log('  getAllPhases failed:', e.message);
    }

    // 5. Try getPhase for indices 0, 1
    console.log('\n📝 Checking individual phases...');
    for (let i = 0; i < 3; i++) {
      try {
        const phase = await client.readContract({
          address: V3_COLLECTION,
          abi: V3_ABI,
          functionName: 'getPhase',
          args: [BigInt(i)],
        });
        console.log(`  Phase ${i}: ${phase.name} - ${phase.active ? 'ACTIVE' : 'inactive'} - ${Number(phase.price) / 1e18}G - requiresAllowlist: ${phase.requiresAllowlist}`);
      } catch (e) {
        console.log(`  Phase ${i}: Not found or error`);
        break;
      }
    }

    // 6. Test getEligiblePhases for a random wallet
    console.log('\n🎯 Checking getEligiblePhases (for random address)...');
    const testAddress = '0x1234567890123456789012345678901234567890';
    try {
      const [phaseIds, names, prices, remainingAmounts] = await client.readContract({
        address: V3_COLLECTION,
        abi: V3_ABI,
        functionName: 'getEligiblePhases',
        args: [testAddress, BigInt(1)],
      });
      console.log('  Eligible phase IDs:', phaseIds.map(id => Number(id)));
      console.log('  Eligible phase names:', names);
      console.log('  Eligible phase prices:', prices.map(p => `${Number(p) / 1e18}G`));
    } catch (e) {
      console.log('  getEligiblePhases error:', e.message);
    }

  } catch (error) {
    console.error('Error:', error.message);
  }

  console.log('\n' + '='.repeat(60));
}

main().catch(console.error);
