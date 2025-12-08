import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://qgpfqigfgnlexepgkncd.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const V1_MARKETPLACE = '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473';
const V2_MARKETPLACE = '0x7626b51d7dc02d4ffe15336fcf26bacea2ff6140';

async function checkOwners() {
  // Find NFTs owned by marketplace contracts
  const { data: v1Owned } = await supabase
    .from('nft_metadata')
    .select('collection_address, token_id, owner_address, is_listed')
    .ilike('owner_address', V1_MARKETPLACE);

  const { data: v2Owned } = await supabase
    .from('nft_metadata')
    .select('collection_address, token_id, owner_address, is_listed')
    .ilike('owner_address', V2_MARKETPLACE);

  console.log(`=== NFTs with V1 Marketplace as Owner: ${v1Owned?.length || 0} ===`);
  v1Owned?.slice(0, 10).forEach(n => {
    console.log(`  ${n.collection_address?.slice(0,10)}... #${n.token_id} is_listed=${n.is_listed}`);
  });

  console.log(`\n=== NFTs with V2 Marketplace as Owner: ${v2Owned?.length || 0} ===`);
  v2Owned?.slice(0, 10).forEach(n => {
    console.log(`  ${n.collection_address?.slice(0,10)}... #${n.token_id} is_listed=${n.is_listed}`);
  });

  // These NFTs SHOULD still be listed if they're in the marketplace
  console.log('\n=== Summary ===');
  console.log(`V1 marketplace "owns" ${v1Owned?.length || 0} NFTs (these should be active listings!)`);
  console.log(`V2 marketplace "owns" ${v2Owned?.length || 0} NFTs`);
}

checkOwners().catch(console.error);
