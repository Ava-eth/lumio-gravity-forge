import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://yvjgwkgqpikeesmqxndt.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl2amd3a2dxcGlrZWVzbXF4bmR0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzI4MjI0NDYsImV4cCI6MjA0ODM5ODQ0Nn0.P4SPrfAqpAD8CQzSxI0Z25NfoB4EyF5rypMgNf4WSIQ'
);

async function check() {
  // Check marketplace_items
  const { data: items, error } = await supabase
    .from('marketplace_items')
    .select('contract_address, token_id, seller_wallet_address, marketplace_contract, price, is_active')
    .eq('is_active', true)
    .limit(10);
  
  console.log('\n=== Active Marketplace Items ===');
  if (error) {
    console.error('Error:', error.message);
  } else if (!items?.length) {
    console.log('No active items found');
  } else {
    console.log(`Found ${items.length} active items:`);
    items.forEach(i => {
      console.log(`  ${i.contract_address.slice(0,10)}.../${i.token_id}: seller=${i.seller_wallet_address?.slice(0,10)}..., marketplace=${i.marketplace_contract?.slice(0,10) || 'NULL'}, price=${i.price}`);
    });
  }
  
  // Check indexer_state
  const { data: state, error: stateError } = await supabase
    .from('indexer_state')
    .select('*')
    .eq('indexer_name', 'all_marketplace_events')
    .single();
  
  console.log('\n=== Indexer State ===');
  if (stateError) {
    console.error('Error:', stateError.message);
  } else {
    console.log(`Last processed block: ${state?.last_processed_block}`);
    console.log(`Last updated: ${state?.last_updated}`);
  }

  // Check total counts
  const { count: activeCount } = await supabase
    .from('marketplace_items')
    .select('*', { count: 'exact', head: true })
    .eq('is_active', true);
  
  const { count: totalCount } = await supabase
    .from('marketplace_items')
    .select('*', { count: 'exact', head: true });

  console.log('\n=== Marketplace Items Summary ===');
  console.log(`Active items: ${activeCount}`);
  console.log(`Total items: ${totalCount}`);
}

check();
