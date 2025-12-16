import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_ANON_KEY
);

async function checkVerification() {
  console.log('🔍 Checking users with 1/1 collections who became verified creators...\n');

  // Get all verified creators
  const { data: verifiedUsers, error: usersError } = await supabase
    .from('users')
    .select('id, wallet_address, display_name, is_verified_creator, collections_deployed')
    .eq('is_verified_creator', true)
    .gte('collections_deployed', 1);

  if (usersError) {
    console.error('Error fetching users:', usersError);
    return;
  }

  console.log(`Found ${verifiedUsers.length} verified creators with collections\n`);

  for (const user of verifiedUsers) {
    // Get their first collection
    const { data: firstCollection, error: collectionError } = await supabase
      .from('user_contracts')
      .select('contract_name, contract_address, total_minted, max_supply, deployed_at')
      .eq('user_id', user.id)
      .order('deployed_at', { ascending: true })
      .limit(1)
      .single();

    if (collectionError || !firstCollection) continue;

    const totalMinted = Number(firstCollection.total_minted) || 0;
    const maxSupply = Number(firstCollection.max_supply) || 0;
    const mintPercentage = maxSupply > 0 ? Math.round((totalMinted / maxSupply) * 100) : 0;

    // Flag 1/1 collections or those with less than 30% but user is verified
    const is1of1 = maxSupply === 1;
    const lessThan30 = mintPercentage < 30 && !is1of1;

    if (is1of1 || lessThan30) {
      console.log(`❌ ${user.display_name || user.wallet_address.slice(0, 10)}`);
      console.log(`   Wallet: ${user.wallet_address}`);
      console.log(`   First Collection: ${firstCollection.contract_name}`);
      console.log(`   Max Supply: ${maxSupply}${is1of1 ? ' ⚠️  1/1 COLLECTION' : ''}`);
      console.log(`   Minted: ${totalMinted}/${maxSupply} (${mintPercentage}%)`);
      console.log(`   Deployed: ${firstCollection.deployed_at}`);
      console.log(`   Should be verified? ${mintPercentage >= 30 ? 'YES ✅' : 'NO ❌ (but is verified!)'}`);
      console.log('');
    }
  }

  console.log('\n📊 Summary:');
  console.log('The issue: 1/1 collections automatically pass the 30% mint requirement');
  console.log('Because: (1 minted / 1 max) * 100 = 100% ✅');
  console.log('\nSuggested fix: Add minimum max_supply requirement OR exclude 1/1 from percentage check');
}

checkVerification();
