import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

const COLLECTION_ADDRESS = '0xe869068f5eBF5796A98A22007F1a0786e015734C'.toLowerCase();

async function fix() {
  // On-chain values from check-onchain.mjs:
  // Max Supply: 2000
  // Mint Price: 1000000000000000000000 wei = 1000 G
  
  const { data, error } = await supabase
    .from('user_contracts')
    .update({
      max_supply: 2000,
      mint_price: 1000  // 1000 G
    })
    .eq('contract_address', COLLECTION_ADDRESS)
    .select()
    .single();
  
  if (error) {
    console.error('Update error:', error);
  } else {
    console.log('✅ Updated record:');
    console.log('   Max Supply:', data.max_supply);
    console.log('   Mint Price:', data.mint_price, 'G');
  }
}

fix();
