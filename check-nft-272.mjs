import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://wbgvzpvuztqmxnhfucgq.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndpZ3ZacHZ1enRxbXhuaGZ1Y2dxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzQxOTUzODksImV4cCI6MjA0OTc3MTM4OX0.qI7d-DJlLMrEMOhM1DVjr4q_3w7w17J8Y2uKzS6G-kY'
);

console.log('\n🔍 Checking database for NFT 0xcdc5e510323fec7a6f2301881afd3bd523023aca #272...\n');

const { data, error } = await supabase
  .from('external_marketplace_items')
  .select('*')
  .eq('collection_address', '0xcdc5e510323fec7a6f2301881afd3bd523023aca')
  .eq('token_id', '272');

if (error) {
  console.error('❌ Error:', error);
} else if (!data || data.length === 0) {
  console.log('❌ No listing found in database');
} else {
  console.log('✅ Found listing:');
  console.log(JSON.stringify(data[0], null, 2));
  console.log(`\n🔍 List ID: ${data[0].list_id}`);
  console.log(`📍 Is Active: ${data[0].is_active}`);
  console.log(`📊 Status: ${data[0].listing_status}`);
}
