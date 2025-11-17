/**
 * Sync Database Whitelist to Blockchain
 * 
 * This script syncs whitelist addresses from the Supabase database to the smart contract.
 * Use this for collections that had addresses added via CSV import before the blockchain
 * sync feature was implemented.
 * 
 * Usage:
 *   PRIVATE_KEY="0x..." CONTRACT_ADDRESS="0x..." node scripts/sync-whitelist-to-blockchain.mjs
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
];

// Get environment variables
const PRIVATE_KEY = process.env.PRIVATE_KEY;
const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS;
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://qgpfqigfgnlexepgkncd.supabase.co';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY;

if (!PRIVATE_KEY) {
  console.error('❌ Error: PRIVATE_KEY environment variable is required');
  process.exit(1);
}

if (!CONTRACT_ADDRESS) {
  console.error('❌ Error: CONTRACT_ADDRESS environment variable is required');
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

async function main() {
  console.log(`\n🔄 Syncing whitelist for contract: ${CONTRACT_ADDRESS}\n`);

  try {
    // 1. Fetch all whitelisted addresses from database
    console.log('📊 Fetching whitelisted addresses from database...');
    const { data: addresses, error } = await supabase
      .from('contract_whitelist')
      .select('wallet_address')
      .eq('contract_address', CONTRACT_ADDRESS.toLowerCase());

    if (error) {
      throw new Error(`Failed to fetch addresses: ${error.message}`);
    }

    if (!addresses || addresses.length === 0) {
      console.log('✅ No addresses found in database for this contract');
      return;
    }

    console.log(`📋 Found ${addresses.length} addresses in database\n`);

    // 2. Check which addresses are already on-chain
    console.log('🔍 Checking on-chain whitelist status...');
    const addressesToSync = [];

    for (const { wallet_address } of addresses) {
      try {
        const isWhitelisted = await publicClient.readContract({
          address: CONTRACT_ADDRESS,
          abi: NFT_COLLECTION_ABI,
          functionName: 'whitelist',
          args: [wallet_address],
        });

        if (!isWhitelisted) {
          addressesToSync.push(wallet_address);
          console.log(`  ⏳ ${wallet_address} - needs sync`);
        } else {
          console.log(`  ✅ ${wallet_address} - already synced`);
        }
      } catch (error) {
        console.error(`  ❌ ${wallet_address} - error checking: ${error.message}`);
        // Add to sync list anyway
        addressesToSync.push(wallet_address);
      }
    }

    if (addressesToSync.length === 0) {
      console.log('\n✅ All addresses are already synced to blockchain!');
      return;
    }

    console.log(`\n📤 Need to sync ${addressesToSync.length} addresses to blockchain\n`);

    // 3. Sync addresses to blockchain
    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < addressesToSync.length; i++) {
      const address = addressesToSync[i];
      console.log(`[${i + 1}/${addressesToSync.length}] Syncing ${address}...`);

      try {
        // Send transaction
        const hash = await walletClient.writeContract({
          address: CONTRACT_ADDRESS,
          abi: NFT_COLLECTION_ABI,
          functionName: 'updateWhitelist',
          args: [address, true],
        });

        console.log(`  📝 Transaction sent: ${hash}`);

        // Wait for confirmation
        const receipt = await publicClient.waitForTransactionReceipt({ hash });

        if (receipt.status === 'success') {
          console.log(`  ✅ Confirmed! Gas used: ${receipt.gasUsed.toString()}`);
          successCount++;
        } else {
          console.log(`  ❌ Transaction failed`);
          failCount++;
        }
      } catch (error) {
        console.error(`  ❌ Error: ${error.message}`);
        failCount++;
      }

      // Small delay to avoid overwhelming the RPC
      if (i < addressesToSync.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    }

    // 4. Summary
    console.log(`\n${'='.repeat(60)}`);
    console.log('📊 Sync Summary');
    console.log(`${'='.repeat(60)}`);
    console.log(`Total addresses in database: ${addresses.length}`);
    console.log(`Already synced: ${addresses.length - addressesToSync.length}`);
    console.log(`Successfully synced: ${successCount}`);
    console.log(`Failed: ${failCount}`);
    console.log(`${'='.repeat(60)}\n`);

    if (failCount > 0) {
      console.log('⚠️  Some addresses failed to sync. Please check the errors above.');
      process.exit(1);
    } else {
      console.log('✅ All addresses successfully synced to blockchain!');
    }
  } catch (error) {
    console.error(`\n❌ Fatal error: ${error.message}`);
    process.exit(1);
  }
}

main();
