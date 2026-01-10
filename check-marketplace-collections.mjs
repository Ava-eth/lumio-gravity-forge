import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_ANON_KEY
);

// Check marketplace_collections
const { data: collections, error, count } = await supabase
  .from('marketplace_collections')
  .select('collection_address, collection_name, collection_type, floor_price, total_holders, unique_holders, total_supply, is_verified, deployer_address, stats_updated_at', { count: 'exact' })
  .order('collection_type')
  .limit(30);

if (error) {
  console.log('Error:', error.message);
  process.exit(1);
}

console.log('=== marketplace_collections ===');
console.log('Total rows in result:', collections?.length || 0);

const lumioFactory = collections?.filter(c => c.collection_type === 'lumio_factory') || [];
const external = collections?.filter(c => c.collection_type === 'external') || [];

console.log('\nLumio Factory:', lumioFactory.length);
console.log('External:', external.length);

console.log('\n--- Lumio Factory Collections ---');
lumioFactory.slice(0, 8).forEach(c => {
  console.log({
    name: c.collection_name?.substring(0, 25),
    address: c.collection_address?.slice(0, 12) + '...',
    holders: c.total_holders,
    supply: c.total_supply,
    floor: c.floor_price,
    verified: c.is_verified,
    deployer: c.deployer_address ? c.deployer_address.slice(0, 12) + '...' : 'null',
    updated: c.stats_updated_at?.slice(0, 10)
  });
});

console.log('\n--- External Collections ---');
external.slice(0, 5).forEach(c => {
  console.log({
    name: c.collection_name?.substring(0, 25),
    address: c.collection_address?.slice(0, 12) + '...',
    holders: c.total_holders,
    supply: c.total_supply,
    floor: c.floor_price
  });
});
