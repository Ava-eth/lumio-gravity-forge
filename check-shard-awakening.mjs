import { createPublicClient, http, parseAbi } from 'viem';

const SHARD_AWAKENING_ADDRESS = '0x476db4cfb0829f2e52f36bb38fbaa8c34838b43f';

const gravityChain = {
  id: 1625,
  name: 'Gravity',
  network: 'gravity',
  nativeCurrency: {
    decimals: 18,
    name: 'Gravity',
    symbol: 'G',
  },
  rpcUrls: {
    default: {
      http: ['https://rpc.gravity.xyz'],
    },
    public: {
      http: ['https://rpc.gravity.xyz'],
    },
  },
  blockExplorers: {
    default: {
      name: 'Gravity Explorer',
      url: 'https://explorer.gravity.xyz',
    },
  },
};

const client = createPublicClient({
  chain: gravityChain,
  transport: http(),
});

const abi = parseAbi([
  'function mintEnabled() view returns (bool)',
  'function whitelistEnabled() view returns (bool)',
  'function owner() view returns (address)',
]);

async function checkShardAwakening() {
  console.log('🔍 Checking "The Shard Awakening" collection state...\n');
  console.log(`Contract: ${SHARD_AWAKENING_ADDRESS}\n`);

  try {
    const [mintEnabled, whitelistEnabled] = await Promise.all([
      client.readContract({
        address: SHARD_AWAKENING_ADDRESS,
        abi,
        functionName: 'mintEnabled',
      }),
      client.readContract({
        address: SHARD_AWAKENING_ADDRESS,
        abi,
        functionName: 'whitelistEnabled',
      }),
    ]);

    console.log('📊 Current On-Chain State:');
    console.log(`  mintEnabled: ${mintEnabled ? '✅ TRUE' : '❌ FALSE'}`);
    console.log(`  whitelistEnabled: ${whitelistEnabled ? '⚠️ TRUE' : '✅ FALSE'}\n`);

    // Analyze state
    console.log('📋 Analysis:');
    if (!mintEnabled) {
      console.log('  ⚠️ ISSUE: mintEnabled is FALSE');
      console.log('  → Public toggle is OFF in database but contract is disabled');
      console.log('  → Solution: Toggle PUBLIC ON in ContractManagementCard');
    } else if (whitelistEnabled) {
      console.log('  ⚠️ ISSUE: whitelistEnabled is TRUE');
      console.log('  → Whitelist is enabled but you want public minting');
      console.log('  → Solution: Toggle WHITELIST OFF in admin panel');
    } else {
      console.log('  ✅ PERFECT: mintEnabled=true, whitelistEnabled=false');
      console.log('  → Public minting should work for everyone!');
    }

    // Expected state for "Public + No Whitelist"
    console.log('\n✨ Expected State for "Public + No Whitelist":');
    console.log('  mintEnabled: ✅ TRUE');
    console.log('  whitelistEnabled: ✅ FALSE');
    console.log('  Result: Anyone can mint\n');

  } catch (error) {
    console.error('❌ Error reading contract:', error.message);
  }
}

checkShardAwakening();
