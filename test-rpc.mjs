import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

const WALLET = '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7';

async function test() {
  const { data, error } = await supabase.rpc('get_user_contracts_with_stats', { 
    user_wallet: WALLET 
  });

  if (error) {
    console.error('Error:', error);
    return;
  }

  console.log('RPC result:');
  data.forEach((c, i) => {
    console.log(`\n${i+1}. ${c.contract_name} (${c.contract_symbol})`);
    console.log(`   Address: ${c.contract_address}`);
  });
}

test();
