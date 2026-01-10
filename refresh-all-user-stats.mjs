import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';

// Load environment variables from .env file
const envContent = readFileSync('.env', 'utf8');
const envVars = Object.fromEntries(
  envContent.split('\n')
    .filter(line => line && !line.startsWith('#'))
    .map(line => {
      const [key, ...valueParts] = line.split('=');
      return [key, valueParts.join('=').replace(/^"|"$/g, '')];
    })
);

const supabase = createClient(
  envVars.VITE_SUPABASE_URL,
  envVars.VITE_SUPABASE_PUBLISHABLE_KEY
);

async function refreshAllUserStats() {
  console.log('🔄 Refreshing cache for all users...\n');
  
  // Get all users (use range to bypass 1000 row limit)
  const { data: users, error: usersError } = await supabase
    .from('users')
    .select('wallet_address')
    .order('created_at', { ascending: false })
    .range(0, 9999); // Fetch up to 10k users

  if (usersError) {
    console.log('❌ Error fetching users:', usersError.message);
    return;
  }

  console.log(`📊 Found ${users.length} users to update\n`);

  let successCount = 0;
  let errorCount = 0;
  const errors = [];

  // Process in batches to avoid rate limiting
  const batchSize = 10;
  for (let i = 0; i < users.length; i += batchSize) {
    const batch = users.slice(i, i + batchSize);
    
    console.log(`Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(users.length / batchSize)} (users ${i + 1}-${Math.min(i + batchSize, users.length)})...`);
    
    const promises = batch.map(async (user) => {
      try {
        const { data, error } = await supabase.rpc('refresh_user_stats', {
          user_wallet: user.wallet_address
        });

        if (error) {
          errorCount++;
          errors.push({ wallet: user.wallet_address, error: error.message });
          return null;
        }

        successCount++;
        return data;
      } catch (err) {
        errorCount++;
        errors.push({ wallet: user.wallet_address, error: err.message });
        return null;
      }
    });

    await Promise.all(promises);
    
    // Small delay between batches
    if (i + batchSize < users.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  console.log('\n✅ Update complete!');
  console.log(`   Success: ${successCount}/${users.length}`);
  console.log(`   Errors: ${errorCount}/${users.length}`);

  if (errors.length > 0 && errors.length <= 10) {
    console.log('\n❌ Errors:');
    errors.forEach(e => console.log(`   ${e.wallet}: ${e.error}`));
  } else if (errors.length > 10) {
    console.log(`\n❌ ${errors.length} errors occurred (too many to display)`);
  }

  // Show sample of updated users
  console.log('\n📊 Sample of updated users:');
  const { data: sampleUsers } = await supabase
    .from('users')
    .select('wallet_address, cached_portfolio_value, cached_followers_count, stats_last_updated_at')
    .not('stats_last_updated_at', 'is', null)
    .order('stats_last_updated_at', { ascending: false })
    .limit(5);

  if (sampleUsers) {
    sampleUsers.forEach(u => {
      console.log(`   ${u.wallet_address.slice(0, 10)}...`);
      console.log(`     Portfolio: ${u.cached_portfolio_value || 0} G`);
      console.log(`     Followers: ${u.cached_followers_count || 0}`);
      console.log(`     Updated: ${u.stats_last_updated_at}`);
    });
  }
}

refreshAllUserStats().catch(console.error);
