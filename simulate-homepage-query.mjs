import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

console.log('🔍 Simulating EXACT homepage query...\n');

async function simulateHomepage() {
  // This is EXACTLY what useAllMarketplaceListingsFast does

  // Step 1a: External items
  const { data: externalItems } = await supabase
    .from('external_marketplace_items')
    .select('id, collection_address, token_id, price, listing_type, listing_status, seller_address, buyer_address, marketplace_name, is_active, list_id, transaction_hash, block_number, created_at, updated_at')
    .eq('is_active', true)
    .eq('listing_type', 'fixed')
    .order('price', { ascending: true })
    .limit(50);

  console.log(`External items: ${externalItems?.length || 0}`);

  // Step 1b: Lumio items from enriched view
  const { data: lumioItemsRaw } = await supabase
    .from('nft_enriched_view')
    .select('lumio_marketplace_id, collection_address, token_id, lumio_marketplace_price, lumio_listing_type, lumio_seller_address, lumio_is_active, name, description, image_url, attributes, created_at, updated_at')
    .eq('lumio_is_active', true)
    .not('lumio_marketplace_id', 'is', null)
    .order('lumio_marketplace_price', { ascending: true })
    .limit(50);

  console.log(`Lumio items: ${lumioItemsRaw?.length || 0}`);

  // Now get metadata for external items
  const itemsToFetch = (externalItems || []).map(item => ({
    collection: item.collection_address.toLowerCase(),
    tokenId: item.token_id?.toString() || '0',
  }));

  // Group by collection
  const byCollection = new Map();
  itemsToFetch.forEach(({ collection, tokenId }) => {
    if (!byCollection.has(collection)) {
      byCollection.set(collection, []);
    }
    byCollection.get(collection).push(tokenId);
  });

  // Query metadata
  const metadata = [];
  for (const [collection, tokenIds] of byCollection.entries()) {
    const numericTokenIds = tokenIds.map(t => parseInt(t, 10)).filter(n => !isNaN(n));
    
    const { data } = await supabase
      .from('nft_metadata')
      .select('collection_address, token_id, name, description, image_url, attributes')
      .eq('collection_address', collection)
      .in('token_id', numericTokenIds);
    
    if (data) metadata.push(...data);
  }

  console.log(`Metadata fetched: ${metadata.length}`);

  // Create metadata map
  const metadataMap = new Map(
    metadata.map(m => {
      const key = `${m.collection_address.toLowerCase()}-${m.token_id.toString()}`;
      return [key, m];
    })
  );

  // Now simulate what the frontend receives
  console.log('\n\n=== FINAL COMBINED LISTINGS (what homepage sees) ===\n');

  let withImage = 0;
  let withoutImage = 0;

  // Process external items
  console.log('--- External Items ---\n');
  for (const item of externalItems || []) {
    const key = `${item.collection_address.toLowerCase()}-${item.token_id}`;
    const nft = metadataMap.get(key);
    
    const finalImageUrl = nft?.image_url || null;
    
    if (finalImageUrl && finalImageUrl.trim() !== '') {
      withImage++;
    } else {
      withoutImage++;
      console.log(`❌ NO IMAGE: ${item.collection_address}/${item.token_id}`);
      console.log(`   Name: ${nft?.name || 'Unknown'}`);
      console.log(`   image_url in DB: "${nft?.image_url || 'NULL'}"`);
      console.log('');
    }
  }

  // Process Lumio items (they come with metadata already)
  console.log('\n--- Lumio Items ---\n');
  for (const item of lumioItemsRaw || []) {
    const finalImageUrl = item.image_url;
    
    if (finalImageUrl && finalImageUrl.trim() !== '') {
      withImage++;
    } else {
      withoutImage++;
      console.log(`❌ NO IMAGE: ${item.collection_address}/${item.token_id}`);
      console.log(`   Name: ${item.name || 'Unknown'}`);
      console.log(`   image_url in view: "${item.image_url || 'NULL'}"`);
      console.log('');
    }
  }

  console.log('\n\n📊 SUMMARY');
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`Total listings: ${(externalItems?.length || 0) + (lumioItemsRaw?.length || 0)}`);
  console.log(`✅ With images: ${withImage}`);
  console.log(`❌ Without images: ${withoutImage}`);
  console.log('═══════════════════════════════════════════════════════════\n');

  // Now show the first 10 image URLs
  console.log('\n=== First 20 image URLs (sorted by price) ===\n');
  
  const combined = [];
  
  for (const item of externalItems || []) {
    const key = `${item.collection_address.toLowerCase()}-${item.token_id}`;
    const nft = metadataMap.get(key);
    combined.push({
      name: nft?.name || `NFT #${item.token_id}`,
      collection: item.collection_address,
      token_id: item.token_id,
      image_url: nft?.image_url || null,
      price: item.price,
      source: 'external'
    });
  }
  
  for (const item of lumioItemsRaw || []) {
    combined.push({
      name: item.name || `NFT #${item.token_id}`,
      collection: item.collection_address,
      token_id: item.token_id,
      image_url: item.image_url || null,
      price: item.lumio_marketplace_price,
      source: 'lumio'
    });
  }

  // Sort by price ascending (same as frontend)
  combined.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));

  combined.slice(0, 20).forEach((item, i) => {
    const hasImg = item.image_url ? '✅' : '❌';
    console.log(`${i + 1}. ${hasImg} ${item.name} [${item.source}]`);
    console.log(`   Collection: ${item.collection}`);
    console.log(`   Token: ${item.token_id}`);
    console.log(`   Price: ${(Number(item.price || 0) / 1e18).toFixed(4)} G`);
    console.log(`   Image: ${item.image_url || 'NULL'}`);
    console.log('');
  });
}

simulateHomepage().catch(console.error);
