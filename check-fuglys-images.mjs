import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

console.log('🔍 Checking Fuglys NFT image URLs...\n');

async function checkFuglys() {
  // Find Fuglys collection - search by name
  const { data: fuglysNFTs } = await supabase
    .from('nft_metadata')
    .select('collection_address, token_id, name, image_url')
    .ilike('name', '%Fugly%')
    .limit(20);

  console.log(`Found ${fuglysNFTs?.length || 0} Fuglys NFTs\n`);

  if (fuglysNFTs && fuglysNFTs.length > 0) {
    // Group by collection
    const collections = new Set(fuglysNFTs.map(n => n.collection_address));
    console.log(`Collections: ${[...collections].join(', ')}\n`);

    console.log('Sample image URLs:');
    fuglysNFTs.slice(0, 10).forEach(nft => {
      console.log(`\n${nft.name}:`);
      console.log(`  URL: ${nft.image_url}`);
    });

    // Check if any use ipfs.fuglys.art
    const fuglysArt = fuglysNFTs.filter(n => n.image_url?.includes('fuglys.art'));
    const ipfsGateway = fuglysNFTs.filter(n => n.image_url?.includes('gateway.pinata'));
    const cloudflare = fuglysNFTs.filter(n => n.image_url?.includes('cloudflare-ipfs'));
    const rawIpfs = fuglysNFTs.filter(n => n.image_url?.startsWith('ipfs://'));

    console.log('\n\n📊 Image URL patterns:');
    console.log(`  ipfs.fuglys.art: ${fuglysArt.length}`);
    console.log(`  gateway.pinata.cloud: ${ipfsGateway.length}`);
    console.log(`  cloudflare-ipfs: ${cloudflare.length}`);
    console.log(`  Raw ipfs://: ${rawIpfs.length}`);
    console.log(`  Other: ${fuglysNFTs.length - fuglysArt.length - ipfsGateway.length - cloudflare.length - rawIpfs.length}`);
  }

  // Also check external_marketplace_items for Fuglys
  console.log('\n\n=== External marketplace items with Fuglys ===');
  const { data: extFuglys } = await supabase
    .from('external_marketplace_items')
    .select('collection_address, token_id, is_active')
    .eq('is_active', true);

  // Get the actual metadata for these
  if (extFuglys && extFuglys.length > 0) {
    console.log(`Active external listings: ${extFuglys.length}`);
    
    // Check which ones are Fuglys by looking up their metadata
    for (const item of extFuglys.slice(0, 5)) {
      const { data: meta } = await supabase
        .from('nft_metadata')
        .select('name, image_url')
        .eq('collection_address', item.collection_address.toLowerCase())
        .eq('token_id', parseInt(item.token_id, 10))
        .maybeSingle();

      if (meta?.name?.includes('Fugly')) {
        console.log(`\n🎯 Listed Fugly: ${meta.name}`);
        console.log(`   Collection: ${item.collection_address}`);
        console.log(`   Token: ${item.token_id}`);
        console.log(`   Image URL: ${meta.image_url}`);
      }
    }
  }

  // Check ALL listed NFTs and their image URL patterns
  console.log('\n\n=== ALL listed NFTs image URL patterns ===');
  const { data: allListed } = await supabase
    .from('external_marketplace_items')
    .select('collection_address, token_id')
    .eq('is_active', true);

  const urlPatterns = {
    'fuglys.art': 0,
    'pinata': 0,
    'cloudflare': 0,
    'ipfs://': 0,
    'other': 0,
    'null/empty': 0
  };

  for (const item of allListed || []) {
    const { data: meta } = await supabase
      .from('nft_metadata')
      .select('image_url')
      .eq('collection_address', item.collection_address.toLowerCase())
      .eq('token_id', parseInt(item.token_id, 10))
      .maybeSingle();

    const url = meta?.image_url || '';
    if (!url) urlPatterns['null/empty']++;
    else if (url.includes('fuglys.art')) urlPatterns['fuglys.art']++;
    else if (url.includes('pinata')) urlPatterns['pinata']++;
    else if (url.includes('cloudflare')) urlPatterns['cloudflare']++;
    else if (url.startsWith('ipfs://')) urlPatterns['ipfs://']++;
    else urlPatterns['other']++;
  }

  console.log('URL patterns for ALL active listings:');
  Object.entries(urlPatterns).forEach(([pattern, count]) => {
    console.log(`  ${pattern}: ${count}`);
  });
}

checkFuglys().catch(console.error);
