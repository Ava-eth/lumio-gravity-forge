import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://qgpfqigfgnlexepgkncd.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function investigate() {
  // All items updated around 08:45 on Dec 8
  const { data: items } = await supabase
    .from('marketplace_items')
    .select('*')
    .gte('updated_at', '2025-12-08T08:44:00')
    .lte('updated_at', '2025-12-08T08:46:00')
    .order('updated_at', { ascending: true });

  console.log(`=== Items updated between 08:44-08:46 on Dec 8: ${items?.length} ===\n`);
  
  items?.forEach(item => {
    console.log(`${item.collection_address} #${item.token_id}`);
    console.log(`  is_active: ${item.is_active}`);
    console.log(`  updated_at: ${item.updated_at}`);
  });

  // Check V2 marketplace contract listings on blockchain
  console.log('\n=== Checking V2 Marketplace on blockchain ===');
  console.log('V2 Marketplace: 0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140');
  
  // Check if there's a sync function or cron that ran
  console.log('\n=== Check for marketplace sync triggers ===');
  
  // See if there are any items with V2 marketplace
  const { data: v2Items } = await supabase
    .from('marketplace_items')
    .select('*')
    .ilike('marketplace_contract', '%7626%');
  
  console.log(`\nItems with V2 marketplace address: ${v2Items?.length || 0}`);
}

investigate().catch(console.error);
