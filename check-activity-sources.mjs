import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://qgpfqigfgnlexepgkncd.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// The 3 duplicate deploy activities
const txHash = '0x8103d24b858f6866d34aa9ea8e74f77197346ac3f2dab1140382aace39c5d8f0';

async function checkSources() {
  const { data, error } = await supabase
    .from('activities')
    .select('*')
    .eq('transaction_hash', txHash);
  
  if (error) {
    console.error('Error:', error);
    return;
  }

  console.log(`Found ${data.length} activities for tx ${txHash}\n`);
  
  data.forEach((a, i) => {
    console.log(`=== Activity ${i + 1} ===`);
    console.log('ID:', a.id);
    console.log('Type:', a.activity_type);
    console.log('Created:', a.created_at);
    console.log('User ID:', a.user_id);
    console.log('From:', a.from_address);
    console.log('Collection:', a.collection_address);
    console.log('NFT Name:', a.nft_name);
    console.log('Source:', a.source || 'unknown');
    console.log('');
  });
  
  // Check time difference between duplicates
  if (data.length > 1) {
    const times = data.map(a => new Date(a.created_at).getTime());
    const minTime = Math.min(...times);
    const maxTime = Math.max(...times);
    console.log(`Time span between first and last: ${maxTime - minTime}ms`);
  }
}

checkSources().catch(console.error);
