// Quick test to check external_marketplace_items table
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://mflnckzmsbwevbxqrxzr.supabase.co';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1mbG5ja3ptc2J3ZXZieHFyeHpyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzEyODk0NTUsImV4cCI6MjA0Njg2NTQ1NX0.sCt4MgMRLKlEz89-rYfXOxQqFdgwPPLAXxkf1j6KHYY';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testQuery() {
  console.log('🔍 Testing external_marketplace_items queries...\n');

  // Test 1: Get all items
  console.log('1️⃣ Getting all items in table:');
  const { data: allItems, error: allError } = await supabase
    .from('external_marketplace_items')
    .select('*')
    .limit(10);
  
  if (allError) {
    console.error('❌ Error:', allError);
  } else {
    console.log(`✅ Found ${allItems?.length || 0} items`);
    if (allItems && allItems.length > 0) {
      console.log('Sample:', allItems[0]);
    }
  }

  // Test 2: Query specific NFT
  const testCollection = '0xcDc5e510323fec7A6f2301881afd3bd523023aca'.toLowerCase();
  const testTokenId = '14604';
  
  console.log('\n2️⃣ Querying specific NFT:');
  console.log(`   Collection: ${testCollection}`);
  console.log(`   Token ID: ${testTokenId}`);
  
  const { data: nftData, error: nftError } = await supabase
    .from('external_marketplace_items')
    .select('*')
    .eq('collection_address', testCollection)
    .eq('token_id', testTokenId);
  
  if (nftError) {
    console.error('❌ Error:', nftError);
  } else {
    console.log(`✅ Found ${nftData?.length || 0} matching items`);
    if (nftData && nftData.length > 0) {
      console.log('Data:', nftData[0]);
    }
  }

  // Test 3: Count active listings
  console.log('\n3️⃣ Counting active listings:');
  const { count, error: countError } = await supabase
    .from('external_marketplace_items')
    .select('*', { count: 'exact', head: true })
    .eq('is_active', true);
  
  if (countError) {
    console.error('❌ Error:', countError);
  } else {
    console.log(`✅ ${count} active listings in database`);
  }
}

testQuery().catch(console.error);
