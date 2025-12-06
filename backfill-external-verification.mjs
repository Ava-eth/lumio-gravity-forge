/**
 * Backfill External Collection Verification Status
 * 
 * This script checks on-chain verification status for external collections
 * and updates the database accordingly.
 */

import { createPublicClient, http } from 'viem';

const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

const OPEN_MARKET_ADDRESS = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184';
const OPEN_MARKET_ABI = [
  {
    inputs: [{ name: '', type: 'address' }],
    name: 'verifiedCollections',
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
];

const publicClient = createPublicClient({
  chain: {
    id: 1625,
    name: 'Gravity',
    network: 'gravity',
    nativeCurrency: { name: 'Gravity', symbol: 'G', decimals: 18 },
    rpcUrls: {
      default: { http: ['https://rpc.gravity.xyz'] },
      public: { http: ['https://rpc.gravity.xyz'] },
    },
  },
  transport: http('https://rpc.gravity.xyz'),
});

console.log('🔍 Fetching pending/approved external collections...\n');

// Fetch all pending/approved verification requests
const requestsResponse = await fetch(
  `${supabaseUrl}/rest/v1/collection_verification_requests?status=in.(pending,approved)&select=*&order=requested_at.desc`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

const requests = await requestsResponse.json();

if (!Array.isArray(requests) || requests.length === 0) {
  console.log('✅ No pending/approved requests found. All good!');
  process.exit(0);
}

console.log(`📋 Found ${requests.length} pending/approved verification requests\n`);

// Separate Lumio Factory collections from external collections
const lumioFactoryContracts = new Set();

const contractsResponse = await fetch(
  `${supabaseUrl}/rest/v1/user_contracts?select=contract_address`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

const contracts = await contractsResponse.json();
if (Array.isArray(contracts)) {
  contracts.forEach(c => lumioFactoryContracts.add(c.contract_address.toLowerCase()));
}

console.log(`📦 Lumio Factory has ${lumioFactoryContracts.size} collections\n`);

// Check on-chain verification status for each request
let updatedCount = 0;
let skippedCount = 0;
let errorCount = 0;

for (const request of requests) {
  const address = request.contract_address.toLowerCase();
  const isLumioFactory = lumioFactoryContracts.has(address);
  
  console.log(`\n🔍 Checking: ${request.contract_name || 'Unknown'} (${address})`);
  console.log(`   Type: ${isLumioFactory ? 'Lumio Factory' : 'External'}`);
  console.log(`   Current Status: ${request.status}`);
  
  try {
    // Check on-chain verification status
    const isVerified = await publicClient.readContract({
      address: OPEN_MARKET_ADDRESS,
      abi: OPEN_MARKET_ABI,
      functionName: 'verifiedCollections',
      args: [address],
    });
    
    console.log(`   On-chain Verified: ${isVerified}`);
    
    if (isVerified && request.status !== 'verified') {
      // Update to verified status
      const updateResponse = await fetch(
        `${supabaseUrl}/rest/v1/collection_verification_requests?id=eq.${request.id}`,
        {
          method: 'PATCH',
          headers: {
            'apikey': supabaseKey,
            'Authorization': `Bearer ${supabaseKey}`,
            'Content-Type': 'application/json',
            'Prefer': 'return=minimal',
          },
          body: JSON.stringify({
            status: 'verified',
            updated_at: new Date().toISOString(),
          }),
        }
      );
      
      if (updateResponse.ok) {
        console.log(`   ✅ Updated to verified`);
        updatedCount++;
      } else {
        const error = await updateResponse.text();
        console.error(`   ❌ Failed to update: ${error}`);
        errorCount++;
      }
    } else if (!isVerified) {
      console.log(`   ⏭️  Skipped (not verified on-chain yet)`);
      skippedCount++;
    } else {
      console.log(`   ⏭️  Already verified in database`);
      skippedCount++;
    }
    
  } catch (error) {
    console.error(`   ❌ Error: ${error.message}`);
    errorCount++;
  }
}

console.log('\n' + '='.repeat(60));
console.log('📊 Backfill Complete!');
console.log('='.repeat(60));
console.log(`✅ Updated: ${updatedCount}`);
console.log(`⏭️  Skipped: ${skippedCount}`);
console.log(`❌ Errors: ${errorCount}`);
console.log('='.repeat(60));

if (updatedCount > 0) {
  console.log('\n🎉 Collections successfully backfilled to verified status!');
  console.log('   Check the admin panel "Verified" tab to see them.');
}
