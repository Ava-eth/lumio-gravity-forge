import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://gplhtomaqdbhgzlvnyob.supabase.co';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdwbGh0b21hcWRiaGd6bHZueW9iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Mjc2NTYxOTMsImV4cCI6MjA0MzIzMjE5M30.wN1YKoVH-MrYt42LWB6l5WXQ9D09mYZBrHAqb6w5bX8';

const supabase = createClient(supabaseUrl, supabaseKey);

const BRONZE_COLLECTION = '0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de';

async function checkBadgeStatus(walletAddress) {
  console.log(`\n🔍 Checking badge status for: ${walletAddress}\n`);
  
  // 1. Check badge tier configuration
  console.log('1️⃣ Checking badge tier configuration...');
  const { data: badgeTiers, error: tierError } = await supabase
    .from('badge_tiers')
    .select('*')
    .order('tier_level');
    
  if (tierError) {
    console.error('❌ Error fetching badge tiers:', tierError);
  } else {
    console.log('✅ Badge Tiers:', badgeTiers);
  }
  
  // 2. Check NFT ownership
  console.log('\n2️⃣ Checking NFT ownership for Bronze collection...');
  const { data: nfts, error: nftError } = await supabase
    .from('nft_metadata')
    .select('collection_address, token_id, owner_address')
    .ilike('owner_address', walletAddress)
    .ilike('collection_address', BRONZE_COLLECTION);
    
  if (nftError) {
    console.error('❌ Error fetching NFTs:', nftError);
  } else {
    console.log(`✅ Owns ${nfts?.length || 0} NFTs from Bronze collection:`, nfts);
  }
  
  // 3. Calculate badge tier
  console.log('\n3️⃣ Calculating badge tier...');
  const { data: calculatedTier, error: calcError } = await supabase
    .rpc('calculate_user_badge_tier', { wallet_address: walletAddress });
    
  if (calcError) {
    console.error('❌ Error calculating tier:', calcError);
  } else {
    console.log('✅ Calculated Tier:', calculatedTier);
  }
  
  // 4. Check cached badge status
  console.log('\n4️⃣ Checking cached badge in user_badges...');
  const { data: cachedBadge, error: cacheError } = await supabase
    .from('user_badges')
    .select('*')
    .ilike('user_address', walletAddress)
    .single();
    
  if (cacheError && cacheError.code !== 'PGRST116') {
    console.error('❌ Error fetching cached badge:', cacheError);
  } else if (!cachedBadge) {
    console.log('⚠️  No cached badge found - needs refresh');
  } else {
    console.log('✅ Cached Badge:', cachedBadge);
  }
  
  // 5. Check badge LP claim systems
  console.log('\n5️⃣ Checking badge LP claim systems...');
  const { data: claimSystems, error: systemError } = await supabase
    .rpc('get_badge_lp_claim_systems');
    
  if (systemError) {
    console.error('❌ Error fetching claim systems:', systemError);
  } else {
    console.log('✅ Badge LP Claim Systems:');
    claimSystems?.forEach(system => {
      console.log(`   ${system.tier_name}: ${system.enabled ? '✅ ENABLED' : '❌ DISABLED'} - ${system.points_amount} LP`);
    });
  }
  
  // 6. Summary
  console.log('\n📊 SUMMARY:');
  const ownsNFTs = (nfts?.length || 0) > 0;
  const hasTier = calculatedTier?.[0]?.tier_name !== 'None';
  const bronzeEnabled = claimSystems?.find(s => s.tier_name === 'Bronze')?.enabled;
  
  console.log(`   Owns Bronze NFTs: ${ownsNFTs ? '✅ YES' : '❌ NO'}`);
  console.log(`   Has Badge Tier: ${hasTier ? '✅ YES (' + calculatedTier?.[0]?.tier_name + ')' : '❌ NO'}`);
  console.log(`   Bronze Claims Enabled: ${bronzeEnabled ? '✅ YES' : '❌ NO (enable in admin panel)'}`);
  
  if (ownsNFTs && !hasTier) {
    console.log('\n⚠️  ACTION NEEDED: Run refresh_user_badge() to update cache');
  }
  
  if (hasTier && !bronzeEnabled) {
    console.log('\n⚠️  ACTION NEEDED: Enable Bronze badge bonus in Admin Panel > Badge Bonuses tab');
  }
}

const walletAddress = process.argv[2];
if (!walletAddress) {
  console.error('Usage: node check-badge-status.mjs <wallet-address>');
  process.exit(1);
}

checkBadgeStatus(walletAddress).then(() => process.exit(0));
