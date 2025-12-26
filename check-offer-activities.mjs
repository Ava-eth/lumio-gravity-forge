/**
 * Check activities table for offer_received from specific user
 */

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://qgpfqigfgnlexepgkncd.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const USER_ADDRESS = '0xC3B4c774080e9133fc2829894DEf07f66999e7f7'.toLowerCase();

async function main() {
  console.log('=== Checking Activities for offer_received ===\n');
  console.log(`User (from_address): ${USER_ADDRESS}\n`);

  // Check for offer_received where from_address is the user
  const { data: offerActivities, error } = await supabase
    .from('activities')
    .select('*')
    .eq('activity_type', 'offer_received')
    .eq('from_address', USER_ADDRESS)
    .order('created_at', { ascending: false });

  if (error) {
    console.log('Error:', error.message);
    return;
  }

  console.log(`Found ${offerActivities?.length || 0} offer_received activities from this user:\n`);

  offerActivities?.forEach((a, i) => {
    console.log(`--- Offer ${i + 1} ---`);
    console.log(`Collection: ${a.collection_address}`);
    console.log(`Token ID: ${a.token_id}`);
    console.log(`Price: ${a.price} G`);
    console.log(`From: ${a.from_address}`);
    console.log(`To: ${a.to_address}`);
    console.log(`User: ${a.user_address}`);
    console.log(`Tx Hash: ${a.tx_hash}`);
    console.log(`Created: ${a.created_at}`);
    console.log(`Metadata: ${JSON.stringify(a.metadata)}`);
    console.log('');
  });

  // Also check all offer-related activities for this user
  console.log('\n=== All offer activities involving this user ===\n');
  
  const { data: allOffers, error: err2 } = await supabase
    .from('activities')
    .select('*')
    .ilike('activity_type', '%offer%')
    .or(`from_address.eq.${USER_ADDRESS},to_address.eq.${USER_ADDRESS},user_address.eq.${USER_ADDRESS}`)
    .order('created_at', { ascending: false });

  if (err2) {
    console.log('Error:', err2.message);
    return;
  }

  console.log(`Found ${allOffers?.length || 0} offer activities involving this user:\n`);

  allOffers?.forEach((a, i) => {
    console.log(`${i + 1}. ${a.activity_type}: ${a.collection_address?.slice(0,10)}... #${a.token_id}`);
    console.log(`   Price: ${a.price} G`);
    console.log(`   From: ${a.from_address}`);
    console.log(`   Created: ${a.created_at}`);
    console.log('');
  });
}

main().catch(console.error);
