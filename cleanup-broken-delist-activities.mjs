// Script to clean up broken delist activities (ones without NFT images)
// These show as red X icons and were incorrectly showing to all users

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

const supabase = createClient(supabaseUrl, supabaseKey);

async function cleanup() {
  console.log('🧹 Cleaning up broken delist activities...\n');

  // First, let's see what we're dealing with
  const { data: brokenActivities, error: fetchError } = await supabase
    .from('activities')
    .select('id, activity_type, nft_name, nft_image_url, created_at, user_id')
    .eq('activity_type', 'delist')
    .is('nft_image_url', null)
    .order('created_at', { ascending: false });

  if (fetchError) {
    console.error('❌ Error fetching activities:', fetchError.message);
    return;
  }

  console.log(`📊 Found ${brokenActivities?.length || 0} delist activities without images\n`);

  if (!brokenActivities || brokenActivities.length === 0) {
    console.log('✅ No broken activities to clean up!');
    return;
  }

  // Show what we're about to delete
  console.log('Activities to delete:');
  brokenActivities.forEach((a, i) => {
    console.log(`  ${i + 1}. ID: ${a.id.slice(0, 8)}... | user_id: ${a.user_id ? a.user_id.slice(0, 8) + '...' : 'NULL'} | name: ${a.nft_name || 'null'} | created: ${a.created_at}`);
  });

  console.log('\n🗑️ Deleting broken delist activities...');

  // Delete them
  const { error: deleteError, count } = await supabase
    .from('activities')
    .delete()
    .eq('activity_type', 'delist')
    .is('nft_image_url', null);

  if (deleteError) {
    console.error('❌ Error deleting activities:', deleteError.message);
    return;
  }

  console.log(`\n✅ Successfully deleted broken delist activities!`);

  // Verify
  const { data: remaining } = await supabase
    .from('activities')
    .select('id')
    .eq('activity_type', 'delist')
    .is('nft_image_url', null);

  console.log(`📊 Remaining broken activities: ${remaining?.length || 0}`);
}

cleanup().catch(console.error);
