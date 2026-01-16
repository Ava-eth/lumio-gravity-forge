// Test script to debug Recent Listings on homepage
// This simulates what useAllMarketplaceListingsFast does

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://qgpfqigfgnlexepgkncd.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const UNVERIFIED_COLLECTION = '0x1d58167d53f1fde2c243450a729a15c892aff2a3';

async function testRecentListings() {
  console.log('=== Testing Recent Listings Query ===\n');
  
  const limit = 20;

  // Step 1: Get ALL user_contracts to see what's there
  console.log('Step 1: Fetching ALL user_contracts to check data...\n');
  
  const { data: allUserContracts, error: ucError } = await supabase
    .from('user_contracts')
    .select('contract_address, contract_name, is_verified')
    .limit(50);
  
  if (ucError) {
    console.log('Error fetching user_contracts:', ucError.message);
  } else {
    console.log(`Total user_contracts found: ${allUserContracts?.length}`);
    console.log('\nAll contracts:');
    allUserContracts?.forEach(c => {
      console.log(`  ${c.is_verified ? '✅' : '❌'} ${c.contract_name}: ${c.contract_address}`);
    });
  }
  
  // Check if our collection exists with LIKE query
  console.log('\n\nStep 2: Search for the specific collection...\n');
  
  const { data: matchingContracts } = await supabase
    .from('user_contracts')
    .select('contract_address, contract_name, is_verified')
    .ilike('contract_address', `%1d58167d53f1fde2c243450a729a15c892aff2a3%`);
  
  console.log('Matching contracts (case-insensitive):');
  console.log(matchingContracts);

  // Step 3: Get marketplace_items to see what's listed
  console.log('\n\nStep 3: Fetching marketplace_items...\n');
  
  const { data: marketplaceItems, error: miError } = await supabase
    .from('marketplace_items')
    .select('id, contract_address, token_id, price, is_active')
    .eq('is_active', true)
    .limit(20);
  
  if (miError) {
    console.log('Error fetching marketplace_items:', miError.message);
  } else {
    console.log(`Active marketplace items: ${marketplaceItems?.length}`);
    marketplaceItems?.forEach(item => {
      const isUnverified = item.contract_address?.toLowerCase() === UNVERIFIED_COLLECTION.toLowerCase();
      console.log(`  ${isUnverified ? '⚠️ UNVERIFIED' : '  '} Token ${item.token_id} @ ${item.contract_address?.slice(0, 15)}... Price: ${item.price}`);
    });
  }
  
  // Step 4: Cross-reference with user_contracts and external_contracts verification...
  console.log('\n\nStep 4: Cross-reference with user_contracts AND external_contracts verification...\n');
  
  const uniqueCollections = [...new Set(marketplaceItems?.map(i => i.contract_address?.toLowerCase()) || [])];
  
  for (const addr of uniqueCollections) {
    const { data: uc } = await supabase
      .from('user_contracts')
      .select('contract_name, is_verified')
      .eq('contract_address', addr)
      .single();
    
    const { data: ec } = await supabase
      .from('external_contracts')
      .select('name, is_verified')
      .ilike('contract_address', addr)
      .single();
    
    if (uc) {
      console.log(`  ${addr?.slice(0, 15)}... => user_contracts: ${uc.is_verified ? '✅ VERIFIED' : '❌ UNVERIFIED'} ${uc.contract_name}`);
    } else if (ec) {
      console.log(`  ${addr?.slice(0, 15)}... => external_contracts: ${ec.is_verified ? '✅ VERIFIED' : '❌ UNVERIFIED'} ${ec.name}`);
    } else {
      console.log(`  ${addr?.slice(0, 15)}... => ❓ NOT FOUND in either table`);
    }
  }

  // Step 5: Simulate the filtering that SHOULD happen
  console.log('\n\n=== SIMULATING FRONTEND FILTER ===\n');
  
  const [ucResult, ecResult] = await Promise.all([
    supabase.from('user_contracts').select('contract_address').eq('is_verified', true),
    supabase.from('external_contracts').select('contract_address').eq('is_verified', true)
  ]);
  
  const verifiedSet = new Set([
    ...(ucResult.data || []).map(c => c.contract_address?.toLowerCase()),
    ...(ecResult.data || []).map(c => c.contract_address?.toLowerCase())
  ]);
  
  console.log(`Verified addresses in set: ${verifiedSet.size}`);
  
  const filteredItems = (marketplaceItems || []).filter(
    item => verifiedSet.has(item.contract_address?.toLowerCase())
  );
  
  console.log(`Items BEFORE filter: ${marketplaceItems?.length}`);
  console.log(`Items AFTER filter: ${filteredItems.length}`);
  
  console.log('\nFiltered items that SHOULD display:');
  filteredItems.forEach(item => {
    console.log(`  Token ${item.token_id} @ ${item.contract_address?.slice(0, 15)}... Price: ${item.price}`);
  });
  
  // Check for leaked unverified items
  const leakedUnverified = (marketplaceItems || []).filter(
    item => !verifiedSet.has(item.contract_address?.toLowerCase())
  );
  
  console.log('\n⚠️ Items that should be FILTERED OUT:');
  leakedUnverified.forEach(item => {
    console.log(`  Token ${item.token_id} @ ${item.contract_address?.slice(0, 15)}... Price: ${item.price}`);
  });
}

testRecentListings().catch(console.error);
