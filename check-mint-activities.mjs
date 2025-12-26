import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://yfanzemperggmxvfkkft.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlmYW56ZW1wZXJnZ214dmZra2Z0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzY3MTM1ODIsImV4cCI6MjA1MjI4OTU4Mn0.sHJfcnqHgcVfL-lRuPJgfqMPi_T2flHbaSFRE0MfTME'
);

const wallet = process.argv[2]?.toLowerCase() || '0x9c59067ea46e8e025e2adb56ad98cb730e023203';

console.log(`\n🔍 Checking mint activities for: ${wallet}\n`);

// Get mint activities count
const { data, error, count } = await supabase
  .from('activities')
  .select('*', { count: 'exact' })
  .eq('activity_type', 'mint')
  .eq('wallet_address', wallet)
  .order('created_at', { ascending: false });

if (error) {
  console.log('❌ Error:', error.message);
  process.exit(1);
}

console.log(`📊 Total MINT activities: ${count}`);

if (data?.length) {
  console.log(`\n📋 Recent mint activities (showing ${Math.min(data.length, 10)} of ${count}):\n`);
  data.slice(0, 10).forEach((a, i) => {
    console.log(`${i + 1}. Token #${a.token_id}`);
    console.log(`   Collection: ${a.collection_address}`);
    console.log(`   Date: ${a.created_at}`);
    console.log(`   TX: ${a.transaction_hash || 'N/A'}`);
    console.log('');
  });
} else {
  console.log('\n❌ No mint activities found for this wallet');
}

// Also check all activity types for this user
const { data: allData, count: allCount } = await supabase
  .from('activities')
  .select('activity_type', { count: 'exact' })
  .eq('wallet_address', wallet);

if (allCount > 0) {
  const typeCounts = {};
  allData.forEach(a => {
    typeCounts[a.activity_type] = (typeCounts[a.activity_type] || 0) + 1;
  });
  console.log('\n📈 All activity types for this wallet:');
  Object.entries(typeCounts).sort((a, b) => b[1] - a[1]).forEach(([type, cnt]) => {
    console.log(`   ${type}: ${cnt}`);
  });
}
