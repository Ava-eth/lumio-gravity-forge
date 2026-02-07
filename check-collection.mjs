import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://ufpncnajonhqfpkoccuw.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVmcG5jbmFqb25ocWZwa29jY3V3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzU1NzY5OTAsImV4cCI6MjA1MTE1Mjk5MH0.AJMUSJJsAPULH2hv0yG9TLt1X3_2bxHW_4WT3z9xPEQ'
);

const address = '0xc64e8edc45ab9e0ce85007eaaabc2ec09332c1a1';

async function check() {
  // Check user_contracts
  const { data: contract, error: e1 } = await supabase
    .from('user_contracts')
    .select('*')
    .ilike('contract_address', address)
    .single();
  
  console.log('=== USER_CONTRACTS ===');
  if (contract) {
    console.log(JSON.stringify(contract, null, 2));
  } else {
    console.log('NOT FOUND', e1?.message || '');
  }

  // Check activities
  const { data: activities, error: e2 } = await supabase
    .from('activities')
    .select('*')
    .ilike('collection_address', address);
  
  console.log('\n=== ACTIVITIES ===');
  console.log('Count:', activities?.length || 0);
  if (activities && activities.length > 0) {
    activities.forEach(a => console.log(a.activity_type, a.created_at, a.tx_hash?.slice(0, 20)));
  }

  // Check nft_metadata
  const { data: nfts, error: e3 } = await supabase
    .from('nft_metadata')
    .select('token_id, name, owner_address')
    .ilike('collection_address', address)
    .limit(5);
  
  console.log('\n=== NFT_METADATA ===');
  console.log('Count:', nfts?.length || 0);
  if (nfts && nfts.length > 0) {
    nfts.forEach(n => console.log('Token', n.token_id, '-', n.name, '- Owner:', n.owner_address?.slice(0,10)));
  }

  // Check marketplace_collections
  const { data: mktCollection } = await supabase
    .from('marketplace_collections')
    .select('*')
    .ilike('contract_address', address)
    .single();
  
  console.log('\n=== MARKETPLACE_COLLECTIONS ===');
  if (mktCollection) {
    console.log(JSON.stringify(mktCollection, null, 2));
  } else {
    console.log('NOT FOUND');
  }
}

check().catch(console.error);
