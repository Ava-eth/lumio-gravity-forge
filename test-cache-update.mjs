import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';

// Read .env manually
const envFile = readFileSync('.env', 'utf8');
const env = {};
envFile.split('\n').forEach(line => {
  const match = line.match(/^([^=]+)=(.*)$/);
  if (match) env[match[1].trim()] = match[2].trim();
});

const supabase = createClient(
  env.VITE_SUPABASE_URL,
  env.VITE_SUPABASE_PUBLISHABLE_KEY
);

async function testCacheUpdate() {
  console.log('Testing cache update functions...\n');
  
  // Get connected wallet (you'll need to replace this with actual wallet)
  const testWallet = process.argv[2]?.toLowerCase();
  
  if (!testWallet) {
    console.log('❌ Please provide wallet address as argument');
    console.log('Usage: node test-cache-update.mjs 0xYourWalletAddress');
    return;
  }

  console.log(`Testing for wallet: ${testWallet}\n`);

  // Check current cached values
  console.log('📊 Current cached values:');
  const { data: beforeData, error: beforeError } = await supabase
    .from('users')
    .select('wallet_address, cached_portfolio_value, cached_followers_count, stats_last_updated_at')
    .eq('wallet_address', testWallet)
    .single();

  if (beforeError) {
    console.log('❌ Error fetching user:', beforeError.message);
    return;
  }

  console.log('Before:', beforeData);
  console.log('');

  // Manually trigger cache update
  console.log('🔄 Triggering manual cache refresh...');
  const { data: refreshData, error: refreshError } = await supabase
    .rpc('refresh_user_stats', { user_wallet: testWallet });

  if (refreshError) {
    console.log('❌ Error refreshing stats:', refreshError.message);
    console.log('Details:', refreshError);
    return;
  }

  console.log('Refresh result:', refreshData);
  console.log('');

  // Check updated values
  console.log('📊 Updated cached values:');
  const { data: afterData, error: afterError } = await supabase
    .from('users')
    .select('wallet_address, cached_portfolio_value, cached_followers_count, stats_last_updated_at')
    .eq('wallet_address', testWallet)
    .single();

  if (afterError) {
    console.log('❌ Error fetching updated user:', afterError.message);
    return;
  }

  console.log('After:', afterData);
  console.log('');

  // Show the difference
  console.log('📈 Changes:');
  console.log(`Portfolio: ${beforeData?.cached_portfolio_value || 0} G → ${afterData?.cached_portfolio_value || 0} G`);
  console.log(`Followers: ${beforeData?.cached_followers_count || 0} → ${afterData?.cached_followers_count || 0}`);
  console.log(`Last Updated: ${beforeData?.stats_last_updated_at || 'never'} → ${afterData?.stats_last_updated_at || 'never'}`);
}

testCacheUpdate().catch(console.error);
