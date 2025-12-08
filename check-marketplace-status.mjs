import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://qgpfqigfgnlexepgkncd.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function checkMarketplace() {
  console.log('=== Marketplace Items Status ===\n');
  
  // Get all marketplace items
  const { data: items, error } = await supabase
    .from('marketplace_items')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(30);

  if (error) {
    console.error('Error:', error);
    return;
  }

  console.log(`Total items found: ${items.length}\n`);
  
  // Group by status
  const byStatus = {};
  items.forEach(item => {
    const status = item.is_active ? 'ACTIVE' : 'INACTIVE';
    if (!byStatus[status]) byStatus[status] = [];
    byStatus[status].push(item);
  });

  console.log('By Status:');
  Object.entries(byStatus).forEach(([status, list]) => {
    console.log(`  ${status}: ${list.length}`);
  });

  console.log('\n=== Recent Items (sorted by updated_at) ===\n');
  
  items.slice(0, 15).forEach(item => {
    console.log(`Collection: ${item.collection_address?.slice(0, 10)}...`);
    console.log(`  Token ID: ${item.token_id}`);
    console.log(`  Active: ${item.is_active}`);
    console.log(`  Price: ${item.price} G`);
    console.log(`  Marketplace: ${item.marketplace_contract || 'unknown'}`);
    console.log(`  Updated: ${item.updated_at}`);
    console.log(`  Created: ${item.created_at}`);
    console.log('');
  });

  // Check for V2 marketplace specifically
  const V2_MARKETPLACE = '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff0140'.toLowerCase();
  const v2Items = items.filter(i => i.marketplace_contract?.toLowerCase() === V2_MARKETPLACE);
  console.log(`\n=== V2 Marketplace Items: ${v2Items.length} ===`);
  v2Items.forEach(item => {
    console.log(`  ${item.collection_address?.slice(0, 10)}... #${item.token_id} - Active: ${item.is_active}`);
  });

  // Check recent delist activities
  console.log('\n=== Recent Delist Activities ===\n');
  const { data: delists } = await supabase
    .from('activities')
    .select('*')
    .eq('activity_type', 'delist')
    .order('created_at', { ascending: false })
    .limit(10);

  if (delists?.length) {
    delists.forEach(d => {
      console.log(`Delist: ${d.collection_address?.slice(0, 10)}... #${d.token_id}`);
      console.log(`  TX: ${d.transaction_hash}`);
      console.log(`  Created: ${d.created_at}`);
      console.log('');
    });
  } else {
    console.log('No recent delist activities found');
  }
}

checkMarketplace().catch(console.error);
