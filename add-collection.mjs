import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

const WALLET = '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7';
const COLLECTION_ADDRESS = '0xe869068f5eBF5796A98A22007F1a0786e015734C';

async function addCollection() {
  // 1. Get user ID
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id')
    .ilike('wallet_address', WALLET)
    .maybeSingle();

  if (userError || !user) {
    console.error('User not found:', userError);
    return;
  }
  console.log('User ID:', user.id);

  // 2. Check if contract already exists
  const { data: existing } = await supabase
    .from('user_contracts')
    .select('id')
    .eq('contract_address', COLLECTION_ADDRESS.toLowerCase())
    .maybeSingle();

  if (existing) {
    console.log('Contract already exists in database');
    return;
  }

  // 3. Insert contract
  const { data, error } = await supabase
    .from('user_contracts')
    .insert({
      user_id: user.id,
      contract_address: COLLECTION_ADDRESS.toLowerCase(),
      contract_name: 'Lumio OG Badge',
      contract_symbol: 'OG',
      deployment_tx_hash: null,
      max_supply: 10000,
      mint_price: 0,
      royalty_fee: 500
    })
    .select()
    .single();

  if (error) {
    console.error('Insert error:', error);
    return;
  }

  console.log('✅ Collection added to database!');
  console.log(data);
}

addCollection();
