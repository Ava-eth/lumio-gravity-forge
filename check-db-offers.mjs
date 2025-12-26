/**
 * Check database for any offer records
 */

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://swerfrkhgddwiwmhpuxi.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN3ZXJmcmtoZ2Rkd2l3bWhwdXhpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzY2Mjc2NzgsImV4cCI6MjA1MjIwMzY3OH0.sz8FN0DmCRIlMuYGYSGZLsv3D6v4CIblOX5Qzyrz1Ig";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const FUGLY_COLLECTION = '0x34018c5538c148166d106fd702526cd255081480';

async function main() {
  console.log('=== Checking Database for Offer Records ===\n');

  // Check activities table for offer-related activities
  const { data: offerActivities, error: actError } = await supabase
    .from('activities')
    .select('*')
    .ilike('activity_type', '%offer%')
    .order('created_at', { ascending: false })
    .limit(20);

  if (actError) {
    console.log('Activities error:', actError.message);
  } else {
    console.log(`Found ${offerActivities?.length || 0} offer activities:\n`);
    offerActivities?.forEach(a => {
      console.log(`${a.activity_type}: ${a.collection_address?.slice(0,10)}... #${a.token_id} - ${a.price} G`);
      console.log(`  User: ${a.user_address}`);
      console.log(`  Created: ${a.created_at}`);
      console.log('');
    });
  }

  // Check for Fugly-specific activities
  console.log('\n=== Fugly Collection Activities ===\n');
  
  const { data: fuglyActivities, error: fuglyError } = await supabase
    .from('activities')
    .select('*')
    .eq('collection_address', FUGLY_COLLECTION.toLowerCase())
    .order('created_at', { ascending: false })
    .limit(20);

  if (fuglyError) {
    console.log('Fugly activities error:', fuglyError.message);
  } else {
    console.log(`Found ${fuglyActivities?.length || 0} Fugly activities:\n`);
    fuglyActivities?.forEach(a => {
      console.log(`${a.activity_type}: #${a.token_id} - ${a.price || 'N/A'} G`);
      console.log(`  User: ${a.user_address}`);
      console.log(`  Created: ${a.created_at}`);
      console.log('');
    });
  }

  // Check marketplace_items for Fugly
  console.log('\n=== Fugly Marketplace Items ===\n');
  
  const { data: fuglyListings, error: listError } = await supabase
    .from('marketplace_items')
    .select('*')
    .eq('collection_address', FUGLY_COLLECTION.toLowerCase())
    .limit(10);

  if (listError) {
    console.log('Listings error:', listError.message);
  } else {
    console.log(`Found ${fuglyListings?.length || 0} Fugly listings in marketplace_items`);
    fuglyListings?.forEach(l => {
      console.log(`Token #${l.token_id}: ${l.price} G, active: ${l.is_active}`);
    });
  }

  // Check external_marketplace_items
  console.log('\n=== External Marketplace Items (Fugly) ===\n');
  
  const { data: extListings, error: extError } = await supabase
    .from('external_marketplace_items')
    .select('*')
    .eq('collection_address', FUGLY_COLLECTION.toLowerCase())
    .limit(10);

  if (extError) {
    console.log('External listings error:', extError.message);
  } else {
    console.log(`Found ${extListings?.length || 0} Fugly listings in external_marketplace_items`);
    extListings?.forEach(l => {
      console.log(`Token #${l.token_id}: ${l.price} G, active: ${l.is_active}, list_id: ${l.list_id}`);
    });
  }
}

main().catch(console.error);
