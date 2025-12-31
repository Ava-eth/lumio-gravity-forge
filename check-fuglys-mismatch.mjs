import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

console.log('🔍 Checking Fuglys token ID vs name mismatch...\n');

async function checkFuglysMismatch() {
  // Get all Fuglys NFTs
  const { data: fuglys } = await supabase
    .from('nft_metadata')
    .select('collection_address, token_id, name, image_url')
    .ilike('name', '%Fugly%')
    .order('token_id', { ascending: true });

  console.log(`Found ${fuglys?.length || 0} Fuglys NFTs\n`);

  const mismatches = [];
  const empty = [];

  for (const nft of fuglys || []) {
    // Extract number from name (e.g., "Fuglys #175" -> 175)
    const nameMatch = nft.name?.match(/#(\d+)/);
    const nameNumber = nameMatch ? parseInt(nameMatch[1], 10) : null;
    
    // Extract number from image URL (e.g., "175.png" -> 175)
    const imageMatch = nft.image_url?.match(/\/(\d+)\.png$/);
    const imageNumber = imageMatch ? parseInt(imageMatch[1], 10) : null;

    if (!nft.image_url || nft.image_url.trim() === '') {
      empty.push(nft);
    } else if (nameNumber !== null && imageNumber !== null && nameNumber !== imageNumber) {
      mismatches.push({
        ...nft,
        nameNumber,
        imageNumber,
        expectedImageUrl: `https://ipfs.fuglys.art/images/${nameNumber}.png`
      });
    } else if (nft.token_id !== imageNumber && imageNumber !== null) {
      // Token ID doesn't match image number
      console.log(`⚠️  token_id=${nft.token_id}, name="${nft.name}", image has ${imageNumber}`);
    }
  }

  console.log(`\n❌ Empty images: ${empty.length}`);
  empty.slice(0, 5).forEach(nft => {
    console.log(`  - Token ${nft.token_id}: ${nft.name}`);
  });

  console.log(`\n⚠️  Name vs Image number mismatches: ${mismatches.length}`);
  mismatches.slice(0, 10).forEach(nft => {
    console.log(`\n  Token ${nft.token_id}: ${nft.name}`);
    console.log(`    Name number: ${nft.nameNumber}`);
    console.log(`    Image number: ${nft.imageNumber}`);
    console.log(`    Current URL: ${nft.image_url}`);
    console.log(`    Expected URL: ${nft.expectedImageUrl}`);
  });

  // Check specific case from screenshot - the blank ones
  console.log('\n\n=== Checking specific Fuglys that appear blank ===\n');
  
  // The screenshot shows some blank Fuglys - let's check a few token IDs
  const tokensToCheck = [26, 56, 1, 2, 119]; // From screenshot positions
  
  for (const tokenId of tokensToCheck) {
    const { data: nft } = await supabase
      .from('nft_metadata')
      .select('*')
      .eq('collection_address', '0x34018c5538c148166d106fd702526cd255081480')
      .eq('token_id', tokenId)
      .maybeSingle();

    if (nft) {
      console.log(`Token ${tokenId}:`);
      console.log(`  Name: ${nft.name}`);
      console.log(`  Image URL: "${nft.image_url || 'NULL'}"`);
      
      // Test if the image URL is accessible
      if (nft.image_url) {
        try {
          const response = await fetch(nft.image_url, { method: 'HEAD' });
          console.log(`  Accessible: ${response.ok ? '✅ YES' : '❌ NO'} (${response.status})`);
        } catch (e) {
          console.log(`  Accessible: ❌ ERROR - ${e.message}`);
        }
      }
      console.log('');
    } else {
      console.log(`Token ${tokenId}: NOT FOUND in nft_metadata\n`);
    }
  }
}

checkFuglysMismatch().catch(console.error);
