/**
 * Sync All Database Whitelists to Blockchain
 * 
 * This script finds ALL collections with whitelist addresses in the database
 * and syncs them to their respective smart contracts.
 * 
 * Use this to fix all existing collections that were affected by the CSV import bug.
 * 
 * Usage:
 *   PRIVATE_KEY="0x..." node scripts/sync-all-whitelists-to-blockchain.mjs
 */

import { createPublicClient, createWalletClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { createClient } from '@supabase/supabase-js';

// Gravity Chain configuration
const GRAVITY_CHAIN = {
  id: 1625,
  name: 'Gravity',
  network: 'gravity',
  nativeCurrency: {
    decimals: 18,
    name: 'Gravity',
    symbol: 'G',
  },
  rpcUrls: {
    default: { http: ['https://rpc.gravity.xyz'] },
    public: { http: ['https://rpc.gravity.xyz'] },
  },
  blockExplorers: {
    default: { name: 'Gravity Explorer', url: 'https://explorer.gravity.xyz' },
  },
};

// NFT Collection ABI (only the functions we need)
const NFT_COLLECTION_ABI = [
  {
    inputs: [
      { internalType: 'address', name: '_account', type: 'address' },
      { internalType: 'bool', name: '_allowed', type: 'bool' },
    ],
    name: 'updateWhitelist',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'address', name: '', type: 'address' }],
    name: 'whitelist',
    outputs: [{ internalType: 'bool', name: '', type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'name',
    outputs: [{ internalType: 'string', name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
];

// Get environment variables
const PRIVATE_KEY = process.env.PRIVATE_KEY;
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://qgpfqigfgnlexepgkncd.supabase.co';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY;

if (!PRIVATE_KEY) {
  console.error('❌ Error: PRIVATE_KEY environment variable is required');
  process.exit(1);
}

if (!SUPABASE_ANON_KEY) {
  console.error('❌ Error: VITE_SUPABASE_ANON_KEY environment variable is required');
  console.log('💡 You can find this in your .env file or Supabase dashboard');
  process.exit(1);
}

// Initialize clients
const account = privateKeyToAccount(PRIVATE_KEY);
console.log(`📝 Using account: ${account.address}`);

const publicClient = createPublicClient({
  chain: GRAVITY_CHAIN,
  transport: http(),
});

const walletClient = createWalletClient({
  account,
  chain: GRAVITY_CHAIN,
  transport: http(),
});

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function syncCollectionWhitelist(contractAddress, addresses) {
  console.log(`\n${'='.repeat(80)}`);
  console.log(`📋 Processing: ${contractAddress}`);
  console.log(`${'='.repeat(80)}`);

  try {
    // Try to get collection name
    let collectionName = 'Unknown';
    try {
      collectionName = await publicClient.readContract({
        address: contractAddress,
        abi: NFT_COLLECTION_ABI,
        functionName: 'name',
      });
      console.log(`📝 Collection: ${collectionName}`);
    } catch (error) {
      console.log(`⚠️  Could not fetch collection name`);
    }

    console.log(`📊 Found ${addresses.length} addresses in database\n`);

    // Check which addresses need syncing
    const addressesToSync = [];

    for (const walletAddress of addresses) {
      try {
        const isWhitelisted = await publicClient.readContract({
          address: contractAddress,
          abi: NFT_COLLECTION_ABI,
          functionName: 'whitelist',
          args: [walletAddress],
        });

        if (!isWhitelisted) {
          addressesToSync.push(walletAddress);
          console.log(`  ⏳ ${walletAddress} - needs sync`);
        } else {
          console.log(`  ✅ ${walletAddress} - already synced`);
        }
      } catch (error) {
        console.error(`  ❌ ${walletAddress} - error checking: ${error.message}`);
        // Add to sync list anyway
        addressesToSync.push(walletAddress);
      }
    }

    if (addressesToSync.length === 0) {
      console.log('\n✅ All addresses already synced!');
      return {
        contractAddress,
        collectionName,
        total: addresses.length,
        alreadySynced: addresses.length,
        synced: 0,
        failed: 0,
      };
    }

    console.log(`\n📤 Syncing ${addressesToSync.length} addresses to blockchain...\n`);

    // Sync addresses
    let syncedCount = 0;
    let failedCount = 0;

    for (let i = 0; i < addressesToSync.length; i++) {
      const address = addressesToSync[i];
      console.log(`[${i + 1}/${addressesToSync.length}] Syncing ${address}...`);

      try {
        const hash = await walletClient.writeContract({
          address: contractAddress,
          abi: NFT_COLLECTION_ABI,
          functionName: 'updateWhitelist',
          args: [address, true],
        });

        console.log(`  📝 TX: ${hash}`);

        const receipt = await publicClient.waitForTransactionReceipt({ hash });

        if (receipt.status === 'success') {
          console.log(`  ✅ Confirmed! Gas: ${receipt.gasUsed.toString()}`);
          syncedCount++;
        } else {
          console.log(`  ❌ Transaction failed`);
          failedCount++;
        }
      } catch (error) {
        console.error(`  ❌ Error: ${error.message}`);
        failedCount++;
      }

      // Delay between transactions
      if (i < addressesToSync.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    }

    return {
      contractAddress,
      collectionName,
      total: addresses.length,
      alreadySynced: addresses.length - addressesToSync.length,
      synced: syncedCount,
      failed: failedCount,
    };
  } catch (error) {
    console.error(`\n❌ Error processing ${contractAddress}: ${error.message}`);
    return {
      contractAddress,
      collectionName: 'Error',
      total: addresses.length,
      alreadySynced: 0,
      synced: 0,
      failed: addresses.length,
    };
  }
}

async function main() {
  console.log(`\n${'='.repeat(80)}`);
  console.log('🔄 SYNC ALL WHITELISTS TO BLOCKCHAIN');
  console.log(`${'='.repeat(80)}\n`);

  try {
    // 1. Fetch all collections with whitelist addresses
    console.log('📊 Fetching all collections with whitelist addresses...\n');

    const { data: collections, error } = await supabase
      .from('contract_whitelist')
      .select('contract_address, wallet_address')
      .order('contract_address');

    if (error) {
      throw new Error(`Failed to fetch data: ${error.message}`);
    }

    if (!collections || collections.length === 0) {
      console.log('✅ No whitelist addresses found in database');
      return;
    }

    // Group by contract address
    const contractMap = new Map();
    for (const { contract_address, wallet_address } of collections) {
      if (!contractMap.has(contract_address)) {
        contractMap.set(contract_address, []);
      }
      contractMap.get(contract_address).push(wallet_address);
    }

    console.log(`📋 Found ${contractMap.size} collections with whitelist addresses\n`);

    // 2. Process each collection
    const results = [];

    for (const [contractAddress, addresses] of contractMap) {
      const result = await syncCollectionWhitelist(contractAddress, addresses);
      results.push(result);

      // Delay between collections
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    // 3. Print summary
    console.log(`\n\n${'='.repeat(80)}`);
    console.log('📊 FINAL SUMMARY');
    console.log(`${'='.repeat(80)}\n`);

    let totalAddresses = 0;
    let totalAlreadySynced = 0;
    let totalSynced = 0;
    let totalFailed = 0;

    for (const result of results) {
      console.log(`\n${result.collectionName || result.contractAddress}`);
      console.log(`  Contract: ${result.contractAddress}`);
      console.log(`  Total in DB: ${result.total}`);
      console.log(`  Already synced: ${result.alreadySynced}`);
      console.log(`  Newly synced: ${result.synced}`);
      if (result.failed > 0) {
        console.log(`  Failed: ${result.failed} ⚠️`);
      }

      totalAddresses += result.total;
      totalAlreadySynced += result.alreadySynced;
      totalSynced += result.synced;
      totalFailed += result.failed;
    }

    console.log(`\n${'='.repeat(80)}`);
    console.log(`Collections processed: ${results.length}`);
    console.log(`Total addresses in database: ${totalAddresses}`);
    console.log(`Already synced: ${totalAlreadySynced}`);
    console.log(`Newly synced: ${totalSynced}`);
    console.log(`Failed: ${totalFailed}`);
    console.log(`${'='.repeat(80)}\n`);

    if (totalFailed > 0) {
      console.log('⚠️  Some addresses failed to sync. Please check the errors above.');
      process.exit(1);
    } else {
      console.log('✅ All whitelists successfully synced to blockchain!');
    }
  } catch (error) {
    console.error(`\n❌ Fatal error: ${error.message}`);
    process.exit(1);
  }
}

main();
