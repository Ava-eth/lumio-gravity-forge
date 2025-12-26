/**
 * Check timeline of Fugly #86 activities
 */

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://qgpfqigfgnlexepgkncd.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const FUGLY_COLLECTION = '0x34018c5538c148166d106fd702526cd255081480'.toLowerCase();
const TOKEN_ID = 86;
const USER_ADDRESS = '0xc3b4c774080e9133fc2829894def07f66999e7f7'.toLowerCase();

async function main() {
  console.log('=== Timeline of Fugly #86 ===\n');

  // Get ALL activities for Fugly #86
  const { data: allActivities, error } = await supabase
    .from('activities')
    .select('*')
    .eq('collection_address', FUGLY_COLLECTION)
    .eq('token_id', TOKEN_ID)
    .order('created_at', { ascending: true });

  if (error) {
    console.log('Error:', error.message);
    return;
  }

  console.log(`Found ${allActivities?.length || 0} activities for Fugly #86:\n`);

  allActivities?.forEach((a, i) => {
    console.log(`${i + 1}. ${a.created_at}`);
    console.log(`   Type: ${a.activity_type}`);
    console.log(`   From: ${a.from_address}`);
    console.log(`   To: ${a.to_address || 'N/A'}`);
    console.log(`   Price: ${a.price || 'N/A'} G`);
    console.log(`   Tx Hash: ${a.transaction_hash || 'NONE'}`);
    console.log('');
  });

  // Get the specific offer_received activity details
  console.log('\n=== Detailed offer_received record ===\n');
  
  const { data: offerRecord, error: err2 } = await supabase
    .from('activities')
    .select('*')
    .eq('activity_type', 'offer_received')
    .eq('from_address', USER_ADDRESS)
    .single();

  if (err2) {
    console.log('Error:', err2.message);
    return;
  }

  console.log('Full record:');
  console.log(JSON.stringify(offerRecord, null, 2));
}

main().catch(console.error);
