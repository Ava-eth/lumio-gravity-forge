import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://wzpxxxxdrkfmhnablxlb.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind6cHh4eHhkcmtmbWhuYWJseGxiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzQ1NjYwMzksImV4cCI6MjA1MDE0MjAzOX0.VfFzkdvU05i_3R9ZVlh0N7lTWWWMnO_GV7q4UPqGfYk';

const supabase = createClient(supabaseUrl, supabaseKey);

const walletAddress = process.argv[2];

if (!walletAddress) {
  console.log('Usage: node check-user-mints.mjs <WALLET_ADDRESS>');
  process.exit(1);
}

async function checkUserMints() {
  console.log(`\n🔍 Investigating mints for: ${walletAddress}\n`);
  
  // 1. Check if user exists
  const { data: user } = await supabase
    .from('users')
    .select('*')
    .ilike('wallet_address', walletAddress)
    .single();
  
  console.log('1️⃣ User record:');
  if (user) {
    console.log(`   ✅ User ID: ${user.id}`);
    console.log(`   Wallet: ${user.wallet_address}`);
    console.log(`   Discord: ${user.discord_id || 'Not linked'}\n`);
  } else {
    console.log(`   ❌ No user record found\n`);
  }
  
  // 2. Check NFTs table
  const { data: nfts } = await supabase
    .from('nfts')
    .select('*')
    .ilike('owner_address', walletAddress)
    .order('created_at', { ascending: false });
  
  console.log(`2️⃣ NFTs owned (nfts table): ${nfts?.length || 0}`);
  if (nfts && nfts.length > 0) {
    nfts.forEach((nft, i) => {
      console.log(`   ${i + 1}. Token #${nft.token_id} in ${nft.collection_address.slice(0, 10)}...`);
      console.log(`      Created: ${nft.created_at}`);
    });
  } else {
    console.log(`   ❌ No NFTs found\n`);
  }
  
  // 3. Check nft_metadata table
  const { data: metadata } = await supabase
    .from('nft_metadata')
    .select('*')
    .ilike('owner_address', walletAddress)
    .order('created_at', { ascending: false });
  
  console.log(`\n3️⃣ NFT metadata records: ${metadata?.length || 0}`);
  if (metadata && metadata.length > 0) {
    metadata.forEach((meta, i) => {
      console.log(`   ${i + 1}. ${meta.name || 'Unnamed'} (Token #${meta.token_id})`);
      console.log(`      Collection: ${meta.collection_address.slice(0, 10)}...`);
      console.log(`      Created: ${meta.created_at}`);
    });
  } else {
    console.log(`   ❌ No metadata records\n`);
  }
  
  // 4. Check activities for mint events
  if (user) {
    const { data: mintActivities } = await supabase
      .from('activities')
      .select('*')
      .eq('user_id', user.id)
      .eq('activity_type', 'mint')
      .order('created_at', { ascending: false });
    
    console.log(`\n4️⃣ Mint activities: ${mintActivities?.length || 0}`);
    if (mintActivities && mintActivities.length > 0) {
      mintActivities.forEach((activity, i) => {
        console.log(`   ${i + 1}. Mint on ${activity.created_at}`);
        console.log(`      Collection: ${activity.collection_address || 'N/A'}`);
        console.log(`      NFT ID: ${activity.nft_id || 'N/A'}`);
        console.log(`      Details: ${activity.details || 'N/A'}`);
      });
    } else {
      console.log(`   ❌ No mint activities recorded\n`);
    }
  }
  
  // 5. Check collection_wallet_mints
  const { data: walletMints } = await supabase
    .from('collection_wallet_mints')
    .select('*')
    .ilike('wallet_address', walletAddress)
    .order('mint_count', { ascending: false });
  
  console.log(`\n5️⃣ Collection mint counts: ${walletMints?.length || 0}`);
  if (walletMints && walletMints.length > 0) {
    walletMints.forEach((record, i) => {
      console.log(`   ${i + 1}. Collection ${record.collection_address.slice(0, 10)}...`);
      console.log(`      Mints: ${record.mint_count}`);
      console.log(`      Last mint: ${record.last_mint_at || 'Unknown'}`);
    });
  } else {
    console.log(`   ❌ No mint count records\n`);
  }
  
  console.log('\n📊 Summary:');
  console.log(`   - User exists: ${user ? '✅' : '❌'}`);
  console.log(`   - NFTs in database: ${nfts?.length || 0}`);
  console.log(`   - Metadata records: ${metadata?.length || 0}`);
  console.log(`   - Mint activities: ${user && mintActivities ? mintActivities.length : 0}`);
  console.log(`   - Collection mint counts: ${walletMints?.length || 0}`);
  
  if (!nfts || nfts.length === 0) {
    console.log('\n⚠️  ISSUE: User minted but NFT is not in database!');
    console.log('   Possible causes:');
    console.log('   1. Event listener not running when mint occurred');
    console.log('   2. Database insert failed silently');
    console.log('   3. NFT was minted and transferred immediately');
    console.log('   4. Wrong collection address being tracked');
    console.log('\n   Next steps:');
    console.log('   1. Check blockchain for Transfer events from 0x0 to this address');
    console.log('   2. Run backfill-missed-mints.mjs to scan blockchain history');
    console.log('   3. Check event listener logs for errors');
  }
}

checkUserMints();
