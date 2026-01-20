import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://fxjhwfgsyswfryfbchld.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ4amh3ZmdzeXN3ZnJ5ZmJjaGxkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzkyODcxNDUsImV4cCI6MjA1NDg2MzE0NX0.2EHW8-wNZhP2LzVpU-l8f5bz5tfHwZ9eCx0OF9Bpqr0'
);

// Known collections that should have floor prices
const testCollections = [
  { name: 'Lumio OG Badge', address: '0xe869068f5ebf5796a98a22007f1a0786e015734c' },
  { name: 'Welcome to Lumio', address: '0xYOUR_ADDRESS_HERE' }, // Will find from DB
  { name: 'Test Collection', address: '0xYOUR_ADDRESS_HERE' },
];

async function checkFloorPrices() {
  console.log('=== Checking Homepage Floor Price Issue ===\n');

  // 1. Check marketplace_collections data
  console.log('1. Checking marketplace_collections table...');
  const { data: mcData, error: mcError } = await supabase
    .from('marketplace_collections')
    .select('collection_address, collection_name, floor_price, collection_type')
    .or('collection_name.ilike.%OG Badge%,collection_name.ilike.%Welcome%,collection_name.ilike.%Test Collection%')
    .limit(10);

  if (mcError) {
    console.error('Error fetching marketplace_collections:', mcError.message);
  } else {
    console.log('marketplace_collections data:');
    mcData?.forEach(c => {
      console.log(`  - ${c.collection_name}: floor=${c.floor_price}, type=${c.collection_type}, addr=${c.collection_address}`);
    });
  }

  // 2. Check if these collections have active listings
  console.log('\n2. Checking active listings in marketplace_items...');
  
  // Get Lumio Factory collections from marketplace_collections
  const { data: lumioCollections } = await supabase
    .from('marketplace_collections')
    .select('collection_address, collection_name')
    .eq('collection_type', 'lumio_factory')
    .limit(20);

  console.log(`Found ${lumioCollections?.length || 0} Lumio Factory collections`);

  if (lumioCollections?.length) {
    const addresses = lumioCollections.map(c => c.collection_address);
    
    // Check marketplace_items for these addresses
    // NOTE: marketplace_items uses "contract_address", not "collection_address"
    const { data: listings, error: listError } = await supabase
      .from('marketplace_items')
      .select('contract_address, price, is_active, is_sold, is_cancelled, token_id')
      .in('contract_address', addresses)
      .eq('is_active', true)
      .order('price', { ascending: true })
      .limit(50);

    if (listError) {
      console.error('Error fetching marketplace_items:', listError.message);
    } else {
      console.log(`Found ${listings?.length || 0} active listings`);
      
      // Group by collection
      const byCollection = {};
      listings?.forEach(l => {
        const addr = l.contract_address.toLowerCase();
        if (!byCollection[addr]) byCollection[addr] = [];
        byCollection[addr].push(l);
      });

      console.log('\nListings by collection:');
      for (const [addr, items] of Object.entries(byCollection)) {
        const colName = lumioCollections.find(c => c.collection_address.toLowerCase() === addr)?.collection_name || 'Unknown';
        const minPrice = Math.min(...items.map(i => parseFloat(i.price)));
        console.log(`  ${colName}: ${items.length} listings, floor=${minPrice}`);
      }
    }
  }

  // 3. Specifically check OG Badge
  console.log('\n3. Checking OG Badge collection specifically...');
  const ogAddress = '0xe869068f5ebf5796a98a22007f1a0786e015734c';
  
  const { data: ogListings } = await supabase
    .from('marketplace_items')
    .select('*')
    .eq('contract_address', ogAddress)
    .limit(10);

  console.log(`OG Badge listings (exact match): ${ogListings?.length || 0}`);
  ogListings?.forEach(l => {
    console.log(`  Token ${l.token_id}: price=${l.price}, active=${l.is_active}, sold=${l.is_sold}, cancelled=${l.is_cancelled}`);
  });

  // Try lowercase
  const { data: ogListingsLower } = await supabase
    .from('marketplace_items')
    .select('*')
    .eq('contract_address', ogAddress.toLowerCase())
    .limit(10);

  console.log(`OG Badge listings (lowercase): ${ogListingsLower?.length || 0}`);

  // 4. Check if collection_type is correctly set
  console.log('\n4. Checking collection_type distribution...');
  const { data: types } = await supabase
    .from('marketplace_collections')
    .select('collection_type')
    .limit(100);

  const typeCounts = {};
  types?.forEach(t => {
    typeCounts[t.collection_type || 'null'] = (typeCounts[t.collection_type || 'null'] || 0) + 1;
  });
  console.log('Collection types:', typeCounts);

  // 5. Check Hot priority collections
  console.log('\n5. Checking hot_priority collections from user_contracts...');
  const { data: hotPriority } = await supabase
    .from('user_contracts')
    .select('contract_address, collection_name, hot_priority')
    .not('hot_priority', 'is', null)
    .order('hot_priority', { ascending: true })
    .limit(10);

  console.log('Hot priority collections:');
  hotPriority?.forEach(c => {
    console.log(`  ${c.collection_name}: priority=${c.hot_priority}, addr=${c.contract_address}`);
  });

  // Check if these are in marketplace_collections with correct collection_type
  if (hotPriority?.length) {
    const hotAddresses = hotPriority.map(c => c.contract_address.toLowerCase());
    const { data: mcHot } = await supabase
      .from('marketplace_collections')
      .select('collection_address, collection_name, floor_price, collection_type')
      .in('collection_address', hotAddresses);

    console.log('\nHot collections in marketplace_collections:');
    mcHot?.forEach(c => {
      console.log(`  ${c.collection_name}: floor=${c.floor_price}, type=${c.collection_type}`);
    });
  }
}

checkFloorPrices().catch(console.error);
