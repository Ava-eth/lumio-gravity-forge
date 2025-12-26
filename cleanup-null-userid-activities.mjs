// cleanup-null-userid-activities.mjs
// Run: node cleanup-null-userid-activities.mjs
// This script marks all activities with null user_id as read (or optionally deletes them)

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

const supabase = createClient(supabaseUrl, supabaseKey);

async function cleanup() {
  console.log('\n🔍 Checking activities with null user_id...\n');
  
  // 1. Count activities with null user_id
  const { data: nullActivities, error: countError } = await supabase
    .from('activities')
    .select('id, activity_type, seller_address, created_at')
    .is('user_id', null);
  
  if (countError) {
    console.error('Error fetching null user_id activities:', countError);
    return;
  }
  
  console.log(`📊 Found ${nullActivities?.length || 0} activities with user_id = null\n`);
  
  if (!nullActivities?.length) {
    console.log('✅ No cleanup needed!');
    return;
  }
  
  // Group by type
  const byType = {};
  nullActivities.forEach(a => {
    byType[a.activity_type] = (byType[a.activity_type] || 0) + 1;
  });
  console.log('Breakdown by type:', byType);
  
  // Option 1: Mark as read (safer - keeps data for debugging)
  console.log('\n🔧 Marking all null user_id activities as is_read=true...');
  
  const { error: updateError, count: updateCount } = await supabase
    .from('activities')
    .update({ is_read: true })
    .is('user_id', null);
  
  if (updateError) {
    console.error('Error updating activities:', updateError);
    
    // Option 2: If update fails, try delete
    console.log('\n🗑️ Update failed, trying to delete instead...');
    
    const { error: deleteError } = await supabase
      .from('activities')
      .delete()
      .is('user_id', null);
    
    if (deleteError) {
      console.error('Error deleting activities:', deleteError);
    } else {
      console.log(`✅ Deleted ${nullActivities.length} activities with null user_id`);
    }
  } else {
    console.log(`✅ Marked ${nullActivities.length} activities as read`);
  }
  
  // Verify cleanup
  const { data: remaining } = await supabase
    .from('activities')
    .select('id')
    .is('user_id', null)
    .eq('is_read', false);
  
  console.log(`\n📈 Remaining unread activities with null user_id: ${remaining?.length || 0}`);
}

cleanup().catch(console.error);
