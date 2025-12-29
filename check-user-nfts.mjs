import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://wzpxxxxdrkfmhnablxlb.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind6cHh4eHhkcmtmbWhuYWJseGxiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzQ1NjYwMzksImV4cCI6MjA1MDE0MjAzOX0.VfFzkdvU05i_3R9ZVlh0N7lTWWWMnO_GV7q4UPqGfYk';
const supabase = createClient(supabaseUrl, supabaseKey);

const walletAddress = process.argv[2];

if (!walletAddress) {
  console.error('❌ Please provide a wallet address');
  process.exit(1);
}

async function checkUserNFTs() {
  console.log(`\n🔍 Checking data for wallet: ${walletAddress}\n`);
  
  // Check if user exists
  console.log('📋 Checking users table...');
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('*')
    .ilike('wallet_address', walletAddress)
    .single();
  
  if (userError || !user) {
    console.log('❌ User not found in users table');
  } else {
    console.log('✅ User found:', {
      id: user.id,
      wallet: user.wallet_address,
      created_at: user.created_at
    });
  }
  
  // Check activities
  console.log('\n📋 Checking activities table...');
  const { data: activities, error: actError } = await supabase
    .from('activities')
    .select('*')
    .or(`from_address.ilike.${walletAddress},to_address.ilike.${walletAddress}`)
    .order('created_at', { ascending: false });
  
  if (actError) {
    console.log('❌ Error fetching activities:', actError.message);
  } else {
    console.log(`✅ Found ${activities?.length || 0} activities`);
    if (activities && activities.length > 0) {
      console.log('\nRecent activities:');
      activities.slice(0, 5).forEach((act, i) => {
        console.log(`\n  Activity ${i + 1}:`);
        console.log(`    Type: ${act.activity_type}`);
        console.log(`    Collection: ${act.collection_address}`);
        console.log(`    Token ID: ${act.token_id}`);
        console.log(`    From: ${act.from_address}`);
        console.log(`    To: ${act.to_address}`);
        console.log(`    Created: ${act.created_at}`);
      });
    }
  }
  
  // Check nft_metadata
  console.log('\n📋 Checking nft_metadata table...');
  const { data: nftMeta, error: nftError } = await supabase
    .from('nft_metadata')
    .select('*')
    .ilike('owner_address', walletAddress);
  
  if (nftError) {
    console.log('❌ Error fetching nft_metadata:', nftError.message);
  } else {
    console.log(`✅ Found ${nftMeta?.length || 0} NFTs in metadata`);
    if (nftMeta && nftMeta.length > 0) {
      console.log('\nNFT Metadata:');
      nftMeta.forEach((nft, i) => {
        console.log(`\n  NFT ${i + 1}:`);
        console.log(`    Collection: ${nft.collection_address}`);
        console.log(`    Token ID: ${nft.token_id}`);
        console.log(`    Owner: ${nft.owner_address}`);
        console.log(`    Name: ${nft.name || 'N/A'}`);
        console.log(`    Created: ${nft.created_at}`);
        console.log(`    Updated: ${nft.updated_at}`);
      });
    }
  }
  
  // Check nfts table
  console.log('\n📋 Checking nfts table...');
  const { data: nfts, error: nftsError } = await supabase
    .from('nfts')
    .select('*')
    .ilike('owner_address', walletAddress);
  
  if (nftsError) {
    console.log('❌ Error fetching nfts:', nftsError.message);
  } else {
    console.log(`✅ Found ${nfts?.length || 0} NFTs in nfts table`);
    if (nfts && nfts.length > 0) {
      console.log('\nNFTs:');
      nfts.forEach((nft, i) => {
        console.log(`\n  NFT ${i + 1}:`);
        console.log(`    Collection: ${nft.collection_address}`);
        console.log(`    Token ID: ${nft.token_id}`);
        console.log(`    Owner: ${nft.owner_address}`);
        console.log(`    Created: ${nft.created_at}`);
      });
    }
  }
  
  console.log('\n✅ Check complete!\n');
}

checkUserNFTs().catch(console.error);
