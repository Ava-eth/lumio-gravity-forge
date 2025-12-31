import { createClient } from '@supabase/supabase-js';

// Use the same credentials as the app
const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

console.log('🔍 Checking ALL database tables for listings...\n');

async function exhaustiveCheck() {
  // List all tables we should check
  const tables = [
    'marketplace_items',
    'external_marketplace_items', 
    'nfts',
    'nft_metadata',
    'nft_enriched_view',
    'user_contracts'
  ];

  for (const table of tables) {
    console.log(`\n=== ${table} ===`);
    try {
      const { data, count, error } = await supabase
        .from(table)
        .select('*', { count: 'exact' })
        .limit(3);

      if (error) {
        console.log(`  ❌ Error: ${error.message}`);
        continue;
      }

      console.log(`  Total rows: ${count || 0}`);
      
      if (data && data.length > 0) {
        console.log(`  Sample (first row):`);
        const sample = data[0];
        const keys = Object.keys(sample).slice(0, 8); // Show first 8 columns
        keys.forEach(key => {
          let value = sample[key];
          if (typeof value === 'string' && value.length > 50) {
            value = value.slice(0, 50) + '...';
          }
          console.log(`    ${key}: ${value}`);
        });
      }
    } catch (err) {
      console.log(`  ❌ Exception: ${err.message}`);
    }
  }

  // Special check: What does the hook actually query?
  console.log('\n\n=== SIMULATING useAllMarketplaceListingsFast HOOK ===\n');
  
  // Step 1a: External items
  console.log('Step 1a: Querying external_marketplace_items...');
  const { data: ext } = await supabase
    .from('external_marketplace_items')
    .select('id, collection_address, token_id, price, is_active')
    .eq('is_active', true)
    .eq('listing_type', 'fixed')
    .order('price', { ascending: true })
    .limit(50);
  console.log(`  Result: ${ext?.length || 0} rows\n`);

  // Step 1b: Lumio items from enriched view
  console.log('Step 1b: Querying nft_enriched_view...');
  const { data: lumio, error: lumioErr } = await supabase
    .from('nft_enriched_view')
    .select('lumio_marketplace_id, collection_address, token_id, lumio_marketplace_price, lumio_is_active, name, image_url')
    .eq('lumio_is_active', true)
    .not('lumio_marketplace_id', 'is', null)
    .order('lumio_marketplace_price', { ascending: true })
    .limit(50);
    
  if (lumioErr) {
    console.log(`  ❌ Error: ${lumioErr.message}`);
  } else {
    console.log(`  Result: ${lumio?.length || 0} rows`);
    if (lumio && lumio.length > 0) {
      console.log(`\n  First 3 Lumio listings:`);
      lumio.slice(0, 3).forEach((item, i) => {
        console.log(`    ${i+1}. ${item.collection_address}/${item.token_id}`);
        console.log(`       Name: ${item.name || 'N/A'}`);
        console.log(`       Image: ${item.image_url ? '✅ YES' : '❌ NO'}`);
        console.log(`       Price: ${item.lumio_marketplace_price ? (Number(item.lumio_marketplace_price)/1e18).toFixed(4) : 'N/A'} G`);
      });
    }
  }
}

exhaustiveCheck().catch(console.error);
