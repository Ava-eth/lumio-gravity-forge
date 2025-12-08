import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://qgpfqigfgnlexepgkncd.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function checkDuplicates() {
  // Get recent activities
  const { data: activities, error } = await supabase
    .from('activities')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    console.error('Error:', error);
    return;
  }

  console.log('=== Recent Activities (last 50) ===\n');
  
  // Group by transaction hash to find duplicates
  const byTxHash = {};
  activities.forEach(a => {
    const key = a.transaction_hash || 'no-hash';
    if (!byTxHash[key]) byTxHash[key] = [];
    byTxHash[key].push(a);
  });

  // Find duplicates
  const duplicates = Object.entries(byTxHash).filter(([hash, items]) => items.length > 1);
  
  console.log(`Total activities: ${activities.length}`);
  console.log(`Unique transaction hashes: ${Object.keys(byTxHash).length}`);
  console.log(`Duplicate transaction hashes: ${duplicates.length}\n`);

  if (duplicates.length > 0) {
    console.log('=== DUPLICATES FOUND ===\n');
    duplicates.forEach(([hash, items]) => {
      console.log(`Transaction: ${hash}`);
      console.log(`Count: ${items.length} duplicates`);
      items.forEach((item, i) => {
        console.log(`  [${i+1}] ID: ${item.id}`);
        console.log(`      Type: ${item.activity_type}`);
        console.log(`      Collection: ${item.collection_address}`);
        console.log(`      Token ID: ${item.token_id}`);
        console.log(`      Created: ${item.created_at}`);
        console.log(`      Source: ${item.source || 'unknown'}`);
      });
      console.log('');
    });
  }

  // Show recent mint activities specifically
  const mints = activities.filter(a => a.activity_type === 'mint');
  console.log(`\n=== Recent Mints (${mints.length}) ===\n`);
  mints.slice(0, 10).forEach(m => {
    console.log(`ID: ${m.id}`);
    console.log(`  Collection: ${m.collection_address}`);
    console.log(`  Token ID: ${m.token_id}`);
    console.log(`  TX Hash: ${m.transaction_hash}`);
    console.log(`  Created: ${m.created_at}`);
    console.log(`  Source: ${m.source || 'unknown'}`);
    console.log('');
  });
}

checkDuplicates().catch(console.error);
