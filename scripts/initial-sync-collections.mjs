#!/usr/bin/env node

/**
 * Initial Sync Script for Marketplace Collections
 * 
 * This script triggers the initial synchronization of:
 * 1. External collections from Indexer API
 * 2. Stats update for all Lumio Factory collections
 * 
 * Usage:
 *   node scripts/initial-sync-collections.mjs
 * 
 * Prerequisites:
 *   - Edge functions must be deployed
 *   - Set SUPABASE_URL and SUPABASE_ANON_KEY in .env or env variables
 */

import { readFileSync } from 'fs';
import { join } from 'path';

// Load environment variables from .env file
function loadEnv() {
  try {
    const envPath = join(process.cwd(), '.env');
    const envContent = readFileSync(envPath, 'utf-8');
    const envVars = {};
    
    envContent.split('\n').forEach(line => {
      const match = line.match(/^([^=:#]+)=(.*)$/);
      if (match) {
        const key = match[1].trim();
        const value = match[2].trim().replace(/^["']|["']$/g, '');
        envVars[key] = value;
      }
    });
    
    return envVars;
  } catch (error) {
    return {};
  }
}

const env = loadEnv();
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('❌ Error: Missing Supabase credentials');
  console.error('Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (or VITE_SUPABASE_PUBLISHABLE_KEY) in your .env file');
  process.exit(1);
}

async function callEdgeFunction(functionName, body = {}) {
  const url = `${SUPABASE_URL}/functions/v1/${functionName}`;
  
  console.log(`\n🔄 Calling ${functionName}...`);
  console.log(`URL: ${url}`);
  
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error(`❌ Error calling ${functionName}:`, response.status, response.statusText);
      console.error('Response:', data);
      return { success: false, error: data };
    }

    console.log(`✅ ${functionName} completed successfully`);
    console.log('Result:', data);
    return { success: true, data };
  } catch (error) {
    console.error(`❌ Exception calling ${functionName}:`, error.message);
    return { success: false, error: error.message };
  }
}

async function checkTableExists() {
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/marketplace_collections?limit=1`, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      },
    });

    if (response.status === 404) {
      console.error('❌ Table marketplace_collections does not exist!');
      console.error('Please run the migration first: supabase db push');
      return false;
    }

    return true;
  } catch (error) {
    console.error('❌ Error checking table:', error.message);
    return false;
  }
}

async function checkInitialData() {
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/marketplace_collections?select=count`, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Prefer': 'count=exact',
      },
    });

    const data = await response.json();
    const count = response.headers.get('content-range')?.split('/')[1] || 0;
    
    console.log(`\n📊 Current collections in table: ${count}`);
    return parseInt(count);
  } catch (error) {
    console.error('❌ Error checking initial data:', error.message);
    return 0;
  }
}

async function main() {
  console.log('🚀 Starting Initial Sync for Marketplace Collections');
  console.log('=' .repeat(60));

  // Check if table exists
  console.log('\n1️⃣ Checking if marketplace_collections table exists...');
  const tableExists = await checkTableExists();
  if (!tableExists) {
    process.exit(1);
  }
  console.log('✅ Table exists');

  // Check initial data
  console.log('\n2️⃣ Checking initial data...');
  const initialCount = await checkInitialData();
  
  if (initialCount > 0) {
    console.log(`✅ Found ${initialCount} collections already in table`);
    console.log('   (These were auto-synced from user_contracts via trigger)');
  } else {
    console.log('⚠️  No collections found - this is normal if user_contracts is empty');
  }

  // Sync external collections
  console.log('\n3️⃣ Syncing external collections from Indexer API...');
  console.log('   This may take 2-3 minutes for 100+ collections...');
  const externalResult = await callEdgeFunction('sync-external-collections');

  if (!externalResult.success) {
    console.error('\n❌ Failed to sync external collections');
    console.error('   Please check if the edge function is deployed correctly');
    console.error('   Function URL:', `${SUPABASE_URL}/functions/v1/sync-external-collections`);
  }

  // Update stats for Lumio Factory collections
  console.log('\n4️⃣ Updating stats for Lumio Factory collections...');
  const statsResult = await callEdgeFunction('update-collection-stats');

  if (!statsResult.success) {
    console.error('\n❌ Failed to update collection stats');
    console.error('   Please check if the edge function is deployed correctly');
    console.error('   Function URL:', `${SUPABASE_URL}/functions/v1/update-collection-stats`);
  }

  // Final count
  console.log('\n5️⃣ Checking final data...');
  const finalCount = await checkInitialData();

  // Summary
  console.log('\n' + '=' .repeat(60));
  console.log('📊 SUMMARY');
  console.log('=' .repeat(60));
  console.log(`Initial collections: ${initialCount}`);
  console.log(`Final collections:   ${finalCount}`);
  console.log(`Collections added:   ${finalCount - initialCount}`);
  
  if (externalResult.success && statsResult.success) {
    console.log('\n✅ Initial sync completed successfully!');
    console.log('\n📝 Next steps:');
    console.log('   1. Visit your Collections page to see the results');
    console.log('   2. Set up cron jobs for periodic syncing (see docs)');
    console.log('   3. Monitor sync status with: node scripts/check-collection-sync-status.mjs');
  } else {
    console.log('\n⚠️  Initial sync completed with some errors');
    console.log('   Check the logs above for details');
  }
}

main().catch(error => {
  console.error('\n❌ Fatal error:', error);
  process.exit(1);
});
