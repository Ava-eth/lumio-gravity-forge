import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

const WALLET = '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7';
const COLLECTION = '0x74316de712d9db0eb8c2f247ff7689154def6c7b'; // TESR collection

async function check() {
  console.log('=== Checking Mint Limit Feature ===\n');
  
  // 1. Check if column exists
  console.log('1. Checking user_contracts for mint_limit_per_wallet...');
  const { data: contract, error: contractError } = await supabase
    .from('user_contracts')
    .select('contract_name, contract_symbol, mint_limit_per_wallet')
    .eq('contract_address', COLLECTION.toLowerCase())
    .single();
  
  if (contractError) {
    console.log('   Error:', contractError.message);
    if (contractError.message.includes('mint_limit_per_wallet')) {
      console.log('   ❌ Column does not exist - migration not applied!');
    }
  } else {
    console.log('   Collection:', contract.contract_name, `(${contract.contract_symbol})`);
    console.log('   Mint Limit:', contract.mint_limit_per_wallet || 0, '(0 = unlimited)');
  }
  
  // 2. Check collection_wallet_mints table
  console.log('\n2. Checking collection_wallet_mints table...');
  const { data: mints, error: mintsError } = await supabase
    .from('collection_wallet_mints')
    .select('*')
    .eq('collection_address', COLLECTION.toLowerCase())
    .eq('wallet_address', WALLET.toLowerCase());
  
  if (mintsError) {
    console.log('   Error:', mintsError.message);
    if (mintsError.message.includes('does not exist')) {
      console.log('   ❌ Table does not exist - migration not applied!');
    }
  } else {
    console.log('   Records found:', mints?.length || 0);
    if (mints?.length > 0) {
      console.log('   Mint count:', mints[0].mint_count);
    }
  }
  
  // 3. Test can_wallet_mint function
  console.log('\n3. Testing can_wallet_mint RPC function...');
  const { data: canMint, error: rpcError } = await supabase.rpc('can_wallet_mint', {
    p_collection_address: COLLECTION,
    p_wallet_address: WALLET,
    p_amount: 1
  });
  
  if (rpcError) {
    console.log('   Error:', rpcError.message);
    if (rpcError.message.includes('does not exist')) {
      console.log('   ❌ Function does not exist - migration not applied!');
    }
  } else {
    console.log('   Result:', JSON.stringify(canMint, null, 2));
  }
}

check();
