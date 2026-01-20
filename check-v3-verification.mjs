import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://etmqbktqcufnnsohcurd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV0bXFia3RxY3Vmbm5zb2hjdXJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjgxNjc5NDgsImV4cCI6MjA0Mzc0Mzk0OH0.bILNorweydU9k3CRbx4gaKMyjIoc80BFXH77z-QSeos'
);

const v3Address = '0x6a18901796289261f76b1c8bdbfe6f85038c5cd5';

async function check() {
  console.log('Checking V3 Collection:', v3Address);
  console.log('='.repeat(60));
  
  // Check collection_verification_requests
  const { data: verReqs, error: verErr } = await supabase
    .from('collection_verification_requests')
    .select('*')
    .ilike('contract_address', v3Address);
  
  console.log('\n=== collection_verification_requests ===');
  if (verErr) console.log('Error:', verErr.message);
  else if (!verReqs?.length) console.log('No verification request found');
  else console.log(JSON.stringify(verReqs, null, 2));
  
  // Check user_contracts
  const { data: contracts, error: contrErr } = await supabase
    .from('user_contracts')
    .select('contract_address, contract_name, is_verified, is_public, factory_version')
    .ilike('contract_address', v3Address);
  
  console.log('\n=== user_contracts ===');
  if (contrErr) console.log('Error:', contrErr.message);
  else if (!contracts?.length) console.log('No contract found');
  else console.log(JSON.stringify(contracts, null, 2));
  
  // Check marketplace_collections
  const { data: mcData, error: mcErr } = await supabase
    .from('marketplace_collections')
    .select('*')
    .ilike('collection_address', v3Address);
  
  console.log('\n=== marketplace_collections ===');
  if (mcErr) console.log('Error:', mcErr.message);
  else if (!mcData?.length) console.log('No marketplace_collections entry found');
  else console.log(JSON.stringify(mcData, null, 2));
}

check().catch(console.error);
