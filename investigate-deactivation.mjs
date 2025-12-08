import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://qgpfqigfgnlexepgkncd.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function investigate() {
  // Get deactivated items - select ALL columns
  const { data: items, error } = await supabase
    .from('marketplace_items')
    .select('*')
    .eq('is_active', false)
    .order('updated_at', { ascending: false })
    .limit(20);

  if (error) {
    console.error('Error:', error);
    return;
  }

  console.log('=== Deactivated Items ===\n');
  console.log('Sample item columns:', Object.keys(items?.[0] || {}));
  console.log('');
  
  for (const item of items || []) {
    const collectionAddr = item.contract_address;
    console.log(`Token ID: ${item.token_id}`);
    console.log(`  Collection: ${collectionAddr}`);
    console.log(`  Price: ${item.price} G`);
    console.log(`  Marketplace: ${item.marketplace_contract || 'unknown'}`);
    console.log(`  Updated: ${item.updated_at}`);
    console.log(`  Created: ${item.created_at}`);
    
    // Check corresponding nft_metadata
    if (collectionAddr) {
      const { data: metadata } = await supabase
        .from('nft_metadata')
        .select('is_listed, owner_address')
        .eq('collection_address', collectionAddr)
        .eq('token_id', item.token_id)
        .single();
      
      if (metadata) {
        console.log(`  NFT Metadata is_listed: ${metadata.is_listed}`);
        console.log(`  NFT Owner: ${metadata.owner_address?.slice(0, 15)}...`);
      } else {
        console.log(`  NFT Metadata: NOT FOUND`);
      }
    }
    console.log('');
  }

  // Check if there's a pattern in update times
  console.log('\n=== Update Time Pattern ===');
  const updateTimes = items?.map(i => i.updated_at?.slice(0, 19)) || [];
  const uniqueTimes = [...new Set(updateTimes)];
  uniqueTimes.forEach(t => {
    const count = updateTimes.filter(ut => ut === t).length;
    console.log(`${t}: ${count} items`);
  });
}

investigate().catch(console.error);
