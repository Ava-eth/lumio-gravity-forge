import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://wzpxxxxdrkfmhnablxlb.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind6cHh4eHhkcmtmbWhuYWJseGxiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzQ1NjYwMzksImV4cCI6MjA1MDE0MjAzOX0.VfFzkdvU05i_3R9ZVlh0N7lTWWWMnO_GV7q4UPqGfYk';

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkActivities() {
  console.log('\n🔍 Checking activities for external marketplace...\n');
  
  // Check your wallet's user_id
  const walletAddress = '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7';
  
  const { data: user } = await supabase
    .from('users')
    .select('id, wallet_address')
    .ilike('wallet_address', walletAddress)
    .single();
  
  console.log('User:', user);
  
  if (!user) {
    console.log('❌ User not found!');
    return;
  }
  
  // Check all activities for this user
  const { data: activities } = await supabase
    .from('activities')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(20);
  
  console.log(`\n�� Found ${activities?.length || 0} activities:\n`);
  
  activities?.forEach((activity, i) => {
    console.log(`${i + 1}. ${activity.activity_type} - ${activity.created_at}`);
    console.log(`   Collection: ${activity.collection_id}`);
    console.log(`   NFT: ${activity.nft_id}`);
    console.log(`   Details: ${activity.details}`);
    console.log(`   Read: ${activity.is_read}`);
    console.log('');
  });
  
  // Check external marketplace items
  const { data: items } = await supabase
    .from('external_marketplace_items')
    .select('*')
    .eq('collection_address', '0x7b64d4cc248fd06b95899a9b74c3ec27cb2d94c0')
    .in('token_id', ['7488', '7490']);
  
  console.log('\n📦 External marketplace items:\n');
  items?.forEach(item => {
    console.log(`Token #${item.token_id}:`);
    console.log(`  Price: ${item.price} G`);
    console.log(`  Status: ${item.listing_status}`);
    console.log(`  Active: ${item.is_active}`);
    console.log(`  List ID: ${item.list_id}`);
    console.log(`  Block: ${item.block_number}`);
    console.log('');
  });
}

checkActivities().catch(console.error);
