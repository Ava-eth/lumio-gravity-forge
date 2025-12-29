import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://wzpxxxxdrkfmhnablxlb.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind6cHh4eHhkcmtmbWhuYWJseGxiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzQ1NjYwMzksImV4cCI6MjA1MDE0MjAzOX0.VfFzkdvU05i_3R9ZVlh0N7lTWWWMnO_GV7q4UPqGfYk';
const supabase = createClient(supabaseUrl, supabaseKey);

const walletAddress = '0x8eb27a7913e5617E6fbeea77ee3d0c5e19e0c1e6';

async function checkWalletUUID() {
  console.log(`\n🔍 Checking UUID for wallet: ${walletAddress}\n`);
  
  try {
    // Try to find user by exact wallet match (case-insensitive)
    const { data: userData, error: userError } = await supabase
      .rpc('get_user_by_wallet', { wallet: walletAddress.toLowerCase() });
    
    if (userData) {
      console.log('✅ Found user via RPC:', userData);
      return userData;
    }
    
    // Fallback: Direct query
    const { data: users, error: directError } = await supabase
      .from('users')
      .select('id, wallet_address, created_at, display_name')
      .eq('wallet_address', walletAddress.toLowerCase());
    
    if (users && users.length > 0) {
      console.log('✅ Found user(s) via direct query:');
      users.forEach(u => {
        console.log(`  UUID: ${u.id}`);
        console.log(`  Wallet: ${u.wallet_address}`);
        console.log(`  Name: ${u.display_name || 'N/A'}`);
        console.log(`  Created: ${u.created_at}`);
      });
      return users[0];
    }
    
    // Try case-insensitive search
    const { data: ilikUsers, error: ilikeError } = await supabase
      .from('users')
      .select('id, wallet_address, created_at, display_name')
      .ilike('wallet_address', walletAddress);
    
    if (ilikUsers && ilikUsers.length > 0) {
      console.log('✅ Found user(s) via case-insensitive search:');
      ilikUsers.forEach(u => {
        console.log(`  UUID: ${u.id}`);
        console.log(`  Wallet: ${u.wallet_address}`);
        console.log(`  Name: ${u.display_name || 'N/A'}`);
        console.log(`  Created: ${u.created_at}`);
      });
      return ilikUsers[0];
    }
    
    console.log('❌ User not found in database');
    console.log('\n📋 Checking if any mint activities exist for this wallet...\n');
    
    // Check for any NFTMinted events in activities
    const { data: mintActivities, error: actError } = await supabase
      .from('activities')
      .select('*')
      .eq('activity_type', 'mint')
      .ilike('to_address', walletAddress)
      .order('created_at', { ascending: false });
    
    if (mintActivities && mintActivities.length > 0) {
      console.log(`✅ Found ${mintActivities.length} mint activities (but user not in users table)`);
      mintActivities.slice(0, 3).forEach((act, i) => {
        console.log(`\n  Mint ${i + 1}:`);
        console.log(`    Collection: ${act.collection_address}`);
        console.log(`    Token ID: ${act.token_id}`);
        console.log(`    To: ${act.to_address}`);
        console.log(`    Created: ${act.created_at}`);
      });
    } else {
      console.log('❌ No mint activities found either');
    }
    
    // Check nft_metadata table
    const { data: nftMeta } = await supabase
      .from('nft_metadata')
      .select('*')
      .ilike('owner_address', walletAddress);
    
    if (nftMeta && nftMeta.length > 0) {
      console.log(`\n✅ Found ${nftMeta.length} NFTs in nft_metadata table`);
      nftMeta.slice(0, 3).forEach((nft, i) => {
        console.log(`\n  NFT ${i + 1}:`);
        console.log(`    Collection: ${nft.collection_address}`);
        console.log(`    Token ID: ${nft.token_id}`);
        console.log(`    Owner: ${nft.owner_address}`);
      });
    }
    
    return null;
    
  } catch (err) {
    console.error('❌ Error:', err.message);
    return null;
  }
}

checkWalletUUID().then(() => {
  console.log('\n✅ Check complete!\n');
  process.exit(0);
});
