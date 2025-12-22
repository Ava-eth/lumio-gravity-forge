#!/usr/bin/env node
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

// Simple env loader
const envFile = fs.readFileSync('.env.local', 'utf-8');
const envVars = {};
envFile.split('\n').forEach((line) => {
  const match = line.match(/^([^=]+)=(.*)$/);
  if (match) {
    envVars[match[1].trim()] = match[2].trim().replace(/^["']|["']$/g, '');
  }
});

const supabase = createClient(
  envVars.VITE_SUPABASE_URL,
  envVars.SUPABASE_SERVICE_ROLE_KEY || envVars.VITE_SUPABASE_ANON_KEY
);

const GUILD_ID = '1419996272906993787';
const TEST_COLLECTIONS = [
  '0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de',
  '0x7431cb86a7f786fef60f8e780c19bdc25edce7c7',
];

async function checkNFTClaimsData() {
  console.log('\n🔍 NFT Claims Diagnostic\n');
  console.log('='.repeat(60));

  // 1. Check if collections exist in user_contracts
  console.log('\n1️⃣ Checking collections in user_contracts...\n');
  for (const collection of TEST_COLLECTIONS) {
    const { data, error } = await supabase
      .from('user_contracts')
      .select('contract_address, name, verified, creator_id')
      .ilike('contract_address', collection);

    if (error) {
      console.log(`❌ ${collection}: Error - ${error.message}`);
    } else if (!data || data.length === 0) {
      console.log(`⚠️  ${collection}: Not found in user_contracts`);
    } else {
      console.log(`✅ ${collection}:`);
      console.log(`   Name: ${data[0].name}`);
      console.log(`   Verified: ${data[0].verified}`);
      console.log(`   Creator: ${data[0].creator_id}`);
    }
  }

  // 2. Check mint activities for these collections
  console.log('\n2️⃣ Checking mint activities...\n');
  for (const collection of TEST_COLLECTIONS) {
    const { data, error, count } = await supabase
      .from('activities')
      .select('id, user_id, token_id, activity_type', { count: 'exact' })
      .ilike('contract_address', collection)
      .eq('activity_type', 'mint')
      .limit(5);

    if (error) {
      console.log(`❌ ${collection}: Error - ${error.message}`);
    } else {
      console.log(`✅ ${collection}: ${count} total mints`);
      if (data && data.length > 0) {
        console.log(`   Recent mints:`);
        data.forEach((mint, i) => {
          console.log(`   ${i + 1}. User: ${mint.user_id?.slice(0, 10)}..., Token: #${mint.token_id}`);
        });
      }
    }
  }

  // 3. Check users with Discord IDs who have minted
  console.log('\n3️⃣ Checking users with Discord IDs who minted...\n');
  for (const collection of TEST_COLLECTIONS) {
    const { data: activities, error: actError } = await supabase
      .from('activities')
      .select('user_id')
      .ilike('contract_address', collection)
      .eq('activity_type', 'mint')
      .limit(20);

    if (actError) {
      console.log(`❌ ${collection}: Error fetching activities - ${actError.message}`);
      continue;
    }

    if (!activities || activities.length === 0) {
      console.log(`⚠️  ${collection}: No mint activities found`);
      continue;
    }

    const userIds = [...new Set(activities.map((a) => a.user_id).filter(Boolean))];
    
    const { data: users, error: userError } = await supabase
      .from('users')
      .select('wallet_address, discord_id, discord_username')
      .in('wallet_address', userIds);

    if (userError) {
      console.log(`❌ ${collection}: Error fetching users - ${userError.message}`);
      continue;
    }

    const usersWithDiscord = users?.filter((u) => u.discord_id) || [];
    console.log(`✅ ${collection}:`);
    console.log(`   Total minters: ${userIds.length}`);
    console.log(`   Minters with Discord: ${usersWithDiscord.length}`);
    
    if (usersWithDiscord.length > 0) {
      console.log(`   Sample users:`);
      usersWithDiscord.slice(0, 3).forEach((u, i) => {
        console.log(`   ${i + 1}. Wallet: ${u.wallet_address?.slice(0, 10)}...`);
        console.log(`      Discord: ${u.discord_username || 'N/A'} (${u.discord_id})`);
      });
    }
  }

  // 4. Check claim history table (if it exists)
  console.log('\n4️⃣ Checking claim history...\n');
  const { data: claimHistory, error: historyError } = await supabase
    .from('nft_claim_history')
    .select('*')
    .limit(10);

  if (historyError) {
    if (historyError.message.includes('does not exist')) {
      console.log('⚠️  nft_claim_history table does not exist (expected for bot-managed claims)');
    } else {
      console.log(`❌ Error checking claim history: ${historyError.message}`);
    }
  } else {
    console.log(`✅ Found ${claimHistory?.length || 0} claim records`);
  }

  console.log('\n' + '='.repeat(60));
  console.log('\n💡 Summary:');
  console.log('   - Bot needs to query "activities" table with activity_type="mint"');
  console.log('   - Join with "users" table to match wallet_address → discord_id');
  console.log('   - Collection addresses should match case-insensitively');
  console.log('');
}

checkNFTClaimsData().catch(console.error);
