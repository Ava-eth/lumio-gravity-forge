import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://qgpfqigfgnlexepgkncd.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function check() {
  console.log('\n=== CHECKING NFT_ENRICHED_VIEW (used by useRecentListings) ===');
  
  // This is EXACTLY what useRecentListings queries
  const { data: lumioItemsRaw, error: lumioError } = await supabase
    .from('nft_enriched_view')
    .select('lumio_marketplace_id, collection_address, token_id, lumio_marketplace_price, lumio_is_active, name, image_url, created_at')
    .eq('lumio_is_active', true)
    .not('lumio_marketplace_id', 'is', null)
    .order('created_at', { ascending: false })
    .limit(20);

  console.log('Lumio view error:', lumioError);
  console.log('Lumio items from view:', lumioItemsRaw?.length || 0);

  // Check external_marketplace_items
  const { data: externalItems, error: externalError } = await supabase
    .from('external_marketplace_items')
    .select('id, collection_address, token_id, price, is_active, created_at')
    .eq('is_active', true)
    .eq('listing_type', 'fixed')
    .order('created_at', { ascending: false })
    .limit(20);

  console.log('External error:', externalError);
  console.log('External items:', externalItems?.length || 0);

  // Get all addresses
  const allAddresses = [
    ...(externalItems || []).map(item => item.collection_address),
    ...(lumioItemsRaw || []).map(item => item.collection_address),
  ].filter(Boolean);
  const uniqueAddresses = [...new Set(allAddresses.map(a => a.toLowerCase()))];
  
  console.log('\nUnique collection addresses:', uniqueAddresses.length);

  // Get marketplace_collections for these
  const { data: collections } = await supabase
    .from('marketplace_collections')
    .select('collection_address, collection_name, is_verified')
    .in('collection_address', uniqueAddresses);

  const collectionMap = new Map(
    (collections || []).map(c => [c.collection_address.toLowerCase(), c])
  );

  console.log('\n=== VERIFICATION STATUS FOR EACH LISTING ===\n');

  // Check external items
  if (externalItems?.length) {
    console.log('--- EXTERNAL (Open Market) ---');
    for (const item of externalItems.slice(0, 10)) {
      const coll = collectionMap.get(item.collection_address?.toLowerCase());
      const verified = coll?.is_verified;
      const status = verified === true ? '✅' : verified === false ? '❌' : '⚪';
      const shouldShow = verified !== false ? 'SHOW' : 'HIDE';
      console.log(`${status} ${shouldShow} | ${coll?.collection_name || 'Unknown'} #${item.token_id} | is_verified=${verified}`);
    }
  }

  // Check lumio items  
  if (lumioItemsRaw?.length) {
    console.log('\n--- LUMIO FACTORY ---');
    for (const item of lumioItemsRaw.slice(0, 10)) {
      const coll = collectionMap.get(item.collection_address?.toLowerCase());
      const verified = coll?.is_verified;
      const status = verified === true ? '✅' : verified === false ? '❌' : '⚪';
      const shouldShow = verified !== false ? 'SHOW' : 'HIDE';
      console.log(`${status} ${shouldShow} | ${coll?.collection_name || item.name || 'Unknown'} #${item.token_id} | is_verified=${verified}`);
    }
  }

  // Summary
  const allItems = [...(externalItems || []), ...(lumioItemsRaw || [])];
  let showCount = 0, hideCount = 0;
  
  for (const item of allItems) {
    const addr = item.collection_address?.toLowerCase();
    const coll = collectionMap.get(addr);
    if (coll?.is_verified === false) {
      hideCount++;
    } else {
      showCount++;
    }
  }

  console.log('\n=== SUMMARY ===');
  console.log(`Total listings: ${allItems.length}`);
  console.log(`Should SHOW: ${showCount}`);
  console.log(`Should HIDE: ${hideCount}`);

  // Check Fuglys specifically
  const fuglysAddr = '0x34018c5538c148166d106fd702526cd255081480';
  console.log('\n=== FUGLYS SPECIFIC CHECK ===');
  
  const { data: fuglysInCollection } = await supabase
    .from('marketplace_collections')
    .select('*')
    .ilike('collection_address', fuglysAddr);
  
  console.log('Fuglys in marketplace_collections:', fuglysInCollection);

  // Check external_contracts for Fuglys
  const { data: fuglysExternal } = await supabase
    .from('external_contracts')
    .select('*')
    .ilike('contract_address', fuglysAddr);
  
  console.log('Fuglys in external_contracts:', fuglysExternal);
}

check().catch(console.error);
