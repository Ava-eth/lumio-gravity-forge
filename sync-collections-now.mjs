/**
 * Manual sync script to populate marketplace_collections with current data
 * Run this to fix missing floor prices and collection stats
 */

const SUPABASE_URL = 'https://qgpfqigfgnlexepgkncdmvfmycnelrzw.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzAxMjI2MTAsImV4cCI6MjA0NTY5ODYxMH0.CNyFE36LOkWT-IhT7V2P_ISwNZEvjBOboPqTpz7Xtpo';

async function callEdgeFunction(functionName) {
  console.log(`\n🔄 Calling ${functionName}...`);
  
  const url = `${SUPABASE_URL}/functions/v1/${functionName}`;
  
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
      }
    });

    if (!response.ok) {
      const error = await response.text();
      console.error(`❌ ${functionName} failed:`, error);
      return false;
    }

    const result = await response.json();
    console.log(`✅ ${functionName} completed:`, result);
    return true;
  } catch (error) {
    console.error(`❌ ${functionName} error:`, error.message);
    return false;
  }
}

async function syncAllData() {
  console.log('🚀 Starting collection data sync...');
  console.log('This will populate marketplace_collections with current stats\n');

  // Step 1: Sync external collections from Gravity Explorer
  await callEdgeFunction('sync-external-collections');
  
  // Wait a bit between calls
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  // Step 2: Update stats (floor prices, volumes, etc)
  await callEdgeFunction('update-collection-stats');
  
  console.log('\n✅ Sync completed! Refresh your browser to see updated data.');
  console.log('\n💡 TIP: Set up cron jobs to keep data fresh automatically:');
  console.log('   See docs/CRON_JOBS_SETUP.md for instructions');
}

// Run the sync
syncAllData().catch(console.error);
