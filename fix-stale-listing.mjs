import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://wbgvzpvuztqmxnhfucgq.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndpZ3ZacHZ1enRxbXhuaGZ1Y2dxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzQxOTUzODksImV4cCI6MjA0OTc3MTM4OX0.qI7d-DJlLMrEMOhM1DVjr4q_3w7w17J8Y2uKzS6G-kY'
);

console.log('\\n🔧 Fixing stale listing in database...\\n');

const { data, error } = await supabase
  .from('external_marketplace_items')
  .update({ 
    is_active: false, 
    listing_status: 'cancelled',
    updated_at: new Date().toISOString()
  })
  .eq('collection_address', '0xcdc5e510323fec7a6f2301881afd3bd523023aca')
  .eq('token_id', '272')
  .select();

if (error) {
  console.error('❌ Error:', error);
} else {
  console.log('✅ Database updated successfully!');
  console.log('   NFT will no longer show as listed');
  console.log('   Refresh the page to see changes\\n');
}
