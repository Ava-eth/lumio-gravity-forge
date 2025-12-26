/**
 * Check database for offers from specific user
 */

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://swerfrkhgddwiwmhpuxi.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN3ZXJmcmtoZ2Rkd2l3bWhwdXhpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzY2Mjc2NzgsImV4cCI6MjA1MjIwMzY3OH0.sz8FN0DmCRIlMuYGYSGZLsv3D6v4CIblOX5Qzyrz1Ig";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const USER_ADDRESS = '0xC3B4c774080e9133fc2829894DEf07f66999e7f7'.toLowerCase();
const FUGLY_COLLECTION = '0x34018c5538c148166d106fd702526cd255081480'.toLowerCase();

async function main() {
  console.log('=== Checking Database for User Offers ===\n');
  console.log(`User: ${USER_ADDRESS}`);
  console.log(`Fugly: ${FUGLY_COLLECTION}\n`);

  // Check all activities for this user
  const { data: userActivities, error: userError } = await supabase
    .from('activities')
    .select('*')
    .eq('user_address', USER_ADDRESS)
    .order('created_at', { ascending: false })
    .limit(20);

  if (userError) {
    console.log('User activities error:', userError.message);
  } else {
    console.log(`Found ${userActivities?.length || 0} activities for user:\n`);
    userActivities?.forEach(a => {
      console.log(`[${a.activity_type}] Collection: ${a.collection_address}`);
      console.log(`  Token ID: ${a.token_id}`);
      console.log(`  Price: ${a.price} G`);
      console.log(`  Created: ${a.created_at}`);
      console.log(`  TX Hash: ${a.transaction_hash || 'N/A'}`);
      console.log('');
    });
  }

  // Check specifically for offer activities
  console.log('\n=== All Offer Activities ===\n');
  
  const { data: offerActivities, error: offerError } = await supabase
    .from('activities')
    .select('*')
    .ilike('activity_type', '%offer%')
    .order('created_at', { ascending: false })
    .limit(30);

  if (offerError) {
    console.log('Offer activities error:', offerError.message);
  } else {
    console.log(`Found ${offerActivities?.length || 0} offer activities:\n`);
    offerActivities?.forEach(a => {
      console.log(`[${a.activity_type}] User: ${a.user_address}`);
      console.log(`  Collection: ${a.collection_address}`);
      console.log(`  Token ID: ${a.token_id}`);
      console.log(`  Price: ${a.price} G`);
      console.log(`  Created: ${a.created_at}`);
      console.log(`  TX Hash: ${a.transaction_hash || 'N/A'}`);
      console.log('');
    });
  }

  // Check Fugly activities
  console.log('\n=== Fugly Collection Activities ===\n');
  
  const { data: fuglyActivities, error: fuglyError } = await supabase
    .from('activities')
    .select('*')
    .eq('collection_address', FUGLY_COLLECTION)
    .order('created_at', { ascending: false })
    .limit(20);

  if (fuglyError) {
    console.log('Fugly activities error:', fuglyError.message);
  } else {
    console.log(`Found ${fuglyActivities?.length || 0} Fugly activities:\n`);
    fuglyActivities?.forEach(a => {
      console.log(`[${a.activity_type}] User: ${a.user_address}`);
      console.log(`  Token ID: ${a.token_id}`);
      console.log(`  Price: ${a.price} G`);
      console.log(`  Created: ${a.created_at}`);
      console.log(`  TX Hash: ${a.transaction_hash || 'N/A'}`);
      console.log('');
    });
  }
}

main().catch(console.error);
