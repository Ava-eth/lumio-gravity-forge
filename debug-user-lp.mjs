import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://llqevvhrpjywsfikhfkl.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxscWV2dmhycGp5d3NmaWtoZmtsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzY3NzI0MTgsImV4cCI6MjA1MjM0ODQxOH0.e4z3gH2h6T2D_3TuFUQVGVCwqGiIVK_FoNbFp3L-Z5o';

const supabase = createClient(supabaseUrl, supabaseKey);

const WALLET = '0xa9308CC5Ac6e28D09eC0724e739bbe884E705747';
const LP_API = 'https://lumio-bot-production.up.railway.app';
const GUILD_ID = '1419996272906993787';

async function debugUser() {
  console.log('='.repeat(60));
  console.log('DEBUGGING LP ISSUES FOR USER:', WALLET);
  console.log('='.repeat(60));
  
  // 1. Check users table
  console.log('\n1. CHECKING SUPABASE USERS TABLE...');
  
  const { data: userExact } = await supabase
    .from('users')
    .select('*')
    .eq('wallet_address', WALLET)
    .maybeSingle();
    
  const { data: userLower } = await supabase
    .from('users')
    .select('*')
    .eq('wallet_address', WALLET.toLowerCase())
    .maybeSingle();
    
  const { data: userIlike } = await supabase
    .from('users')
    .select('*')
    .ilike('wallet_address', WALLET)
    .maybeSingle();
  
  console.log('  - Exact case match:', userExact ? 'FOUND' : 'NOT FOUND');
  console.log('  - Lowercase match:', userLower ? 'FOUND' : 'NOT FOUND');
  console.log('  - Case-insensitive match:', userIlike ? 'FOUND' : 'NOT FOUND');
  
  const user = userExact || userLower || userIlike;
  if (user) {
    console.log('  - User ID:', user.id);
    console.log('  - Wallet in DB:', user.wallet_address);
    console.log('  - Discord ID:', user.discord_id || 'NOT SET');
    console.log('  - Discord Username:', user.discord_username || 'NOT SET');
    console.log('  - Created:', user.created_at);
  } else {
    console.log('  ❌ USER NOT FOUND IN DATABASE!');
    console.log('  This is the root cause - user needs to be created in the users table.');
  }
  
  // 2. Search for sunil discord username
  console.log('\n2. SEARCHING FOR DISCORD USERNAME "sunil"...');
  const { data: sunilUsers } = await supabase
    .from('users')
    .select('wallet_address, discord_id, discord_username')
    .ilike('discord_username', '%sunil%')
    .limit(10);
    
  if (sunilUsers && sunilUsers.length > 0) {
    console.log('  Found users with "sunil" in discord username:');
    sunilUsers.forEach(u => {
      console.log(`    - ${u.wallet_address} => ${u.discord_username} (${u.discord_id})`);
    });
  } else {
    console.log('  No users found with "sunil" in discord username');
  }
  
  // 3. Check LP Bot API for this wallet
  console.log('\n3. CHECKING LP BOT API...');
  try {
    const lpRes = await fetch(`${LP_API}/api/lp-purchase/balance/${WALLET.toLowerCase()}`);
    const lpData = await lpRes.json();
    console.log('  LP Balance API response:', JSON.stringify(lpData, null, 2));
  } catch (e) {
    console.log('  Error fetching LP balance:', e.message);
  }
  
  // 4. Check leaderboard API
  console.log('\n4. CHECKING LEADERBOARD API...');
  try {
    const lbRes = await fetch(`${LP_API}/api/marketplace/lp-users?guild_id=${GUILD_ID}&limit=5`);
    const lbData = await lbRes.json();
    console.log('  Total users returned:', lbData.users?.length || 0);
    if (lbData.users?.length > 0) {
      console.log('  Top 3 users:');
      lbData.users.slice(0, 3).forEach(u => {
        console.log(`    #${u.rank}: ${u.wallet_address?.slice(0, 10)}... - ${u.total_lp} LP (${u.display_name || 'no name'})`);
      });
    }
  } catch (e) {
    console.log('  Error fetching leaderboard:', e.message);
  }
  
  // 5. Check user_stats_cache table
  console.log('\n5. CHECKING USER_STATS_CACHE TABLE...');
  const { data: statsCache } = await supabase
    .from('user_stats_cache')
    .select('*')
    .ilike('wallet_address', WALLET)
    .maybeSingle();
    
  if (statsCache) {
    console.log('  Stats cache found:', JSON.stringify(statsCache, null, 2));
  } else {
    console.log('  No stats cache entry found for this wallet');
  }
  
  // 6. Check activities for this wallet
  console.log('\n6. CHECKING ACTIVITIES TABLE...');
  const { data: activities, count } = await supabase
    .from('activities')
    .select('*', { count: 'exact' })
    .or(`seller_address.ilike.${WALLET},buyer_address.ilike.${WALLET}`)
    .limit(3);
    
  console.log('  Total activities:', count || 0);
  if (activities && activities.length > 0) {
    console.log('  Recent activities:');
    activities.forEach(a => {
      console.log(`    - ${a.activity_type}: ${a.created_at}`);
    });
  }
  
  // 7. Check how Discord role check works for this wallet
  console.log('\n7. CHECKING DISCORD ROLE API...');
  try {
    const roleRes = await fetch(`${LP_API}/api/roles/user-roles?wallet=${WALLET}`);
    const roleData = await roleRes.json();
    console.log('  Discord roles response:', JSON.stringify(roleData, null, 2));
  } catch (e) {
    console.log('  Error fetching roles:', e.message);
  }
  
  console.log('\n' + '='.repeat(60));
  console.log('DIAGNOSIS COMPLETE');
  console.log('='.repeat(60));
}

debugUser().catch(console.error);
