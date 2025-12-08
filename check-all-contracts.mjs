import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

const USER_ID = 'ee61b7df-9656-4e28-bad5-0fe987b66a9e';

async function check() {
  // Check all contracts for this user
  const { data, error } = await supabase
    .from('user_contracts')
    .select('*')
    .eq('user_id', USER_ID)
    .order('created_at', { ascending: false });

  console.log('All contracts for user:');
  data?.forEach((c, i) => {
    console.log(`\n${i+1}. ${c.contract_name} (${c.contract_symbol})`);
    console.log(`   Address: ${c.contract_address}`);
    console.log(`   Created: ${c.created_at}`);
    console.log(`   Verified: ${c.is_verified}`);
  });
  
  if (error) console.error('Error:', error);
}

check();
