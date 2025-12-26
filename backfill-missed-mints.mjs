/**
 * Backfill Script for Missed Mint Activities
 * 
 * This script identifies NFT mints in nft_metadata that don't have corresponding
 * activity records and creates the missing mint activities.
 * 
 * Run with: node backfill-missed-mints.mjs
 * Dry run:  node backfill-missed-mints.mjs --dry-run
 */

import { createClient } from '@supabase/supabase-js';

// Supabase configuration
const SUPABASE_URL = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const DRY_RUN = process.argv.includes('--dry-run');
const BATCH_SIZE = 100;

console.log('🔧 Mint Activity Backfill Script');
console.log('================================');
console.log(`Mode: ${DRY_RUN ? 'DRY RUN (no changes will be made)' : 'LIVE (will create activities)'}`);
console.log('');

async function getOrCreateUser(walletAddress) {
  const normalizedAddress = walletAddress.toLowerCase();
  
  // Try to get existing user
  const { data: existingUser } = await supabase
    .from('users')
    .select('id')
    .ilike('wallet_address', normalizedAddress)
    .single();
  
  if (existingUser) return existingUser.id;
  
  if (DRY_RUN) {
    console.log(`   [DRY RUN] Would create user for ${normalizedAddress}`);
    return null; // In dry run, don't create
  }
  
  // Auto-create user profile
  const displayName = `User ${normalizedAddress.slice(0, 6)}...${normalizedAddress.slice(-4)}`;
  const { data: newUser, error } = await supabase
    .from('users')
    .insert({ 
      wallet_address: normalizedAddress,
      display_name: displayName,
      bio: '',
      avatar_url: '',
      is_verified_creator: false,
      galxe_passport_verified: false,
      profile_completed: false
    })
    .select('id')
    .single();
  
  if (error) {
    console.log(`   ⚠️ Could not create user for ${normalizedAddress}: ${error.message}`);
    return null;
  }
  
  console.log(`   ✅ Created user for ${normalizedAddress}`);
  return newUser?.id || null;
}

async function findMissingMintActivities() {
  console.log('📊 Finding NFTs without mint activity records...');
  
  // First, get all LUMIO factory collections (from user_contracts)
  const { data: lumioCollections, error: collectionsError } = await supabase
    .from('user_contracts')
    .select('contract_address');
  
  if (collectionsError) {
    console.error('❌ Error fetching LUMIO collections:', collectionsError);
    return [];
  }
  
  const lumioAddresses = new Set(
    lumioCollections.map(c => c.contract_address?.toLowerCase()).filter(Boolean)
  );
  
  console.log(`   Found ${lumioAddresses.size} LUMIO factory collections`);
  
  // Get NFTs from nft_metadata ONLY for LUMIO collections
  const { data: allNfts, error: nftError } = await supabase
    .from('nft_metadata')
    .select('collection_address, token_id, owner_address, name, image_url, created_at')
    .order('created_at', { ascending: false });
  
  if (nftError) {
    console.error('❌ Error fetching NFTs:', nftError);
    return [];
  }
  
  // Filter to only LUMIO factory NFTs
  const lumioNfts = allNfts.filter(nft => 
    lumioAddresses.has(nft.collection_address?.toLowerCase())
  );
  
  console.log(`   Found ${lumioNfts.length} NFTs in LUMIO factory collections (out of ${allNfts.length} total)`);
  
  // Get all existing mint activities for LUMIO collections
  const { data: existingMints, error: mintError } = await supabase
    .from('activities')
    .select('collection_address, token_id')
    .eq('activity_type', 'mint');
  
  if (mintError) {
    console.error('❌ Error fetching existing mint activities:', mintError);
    return [];
  }
  
  console.log(`   Found ${existingMints.length} existing mint activity records`);
  
  // Create a Set of existing mint keys for fast lookup
  const existingMintKeys = new Set(
    existingMints.map(m => `${m.collection_address?.toLowerCase()}-${m.token_id}`)
  );
  
  // Find LUMIO NFTs that don't have a corresponding mint activity
  const missingMints = lumioNfts.filter(nft => {
    const key = `${nft.collection_address?.toLowerCase()}-${nft.token_id}`;
    return !existingMintKeys.has(key) && nft.owner_address; // Must have an owner
  });
  
  console.log(`   Found ${missingMints.length} LUMIO NFTs missing mint activity records`);
  console.log('');
  
  return missingMints;
}

async function backfillMintActivities() {
  const missingMints = await findMissingMintActivities();
  
  if (missingMints.length === 0) {
    console.log('✅ No missing mint activities found. All NFTs have activity records.');
    return;
  }
  
  console.log('🔄 Processing missing mint activities...');
  console.log('');
  
  let created = 0;
  let skipped = 0;
  let errors = 0;
  
  // Process in batches
  for (let i = 0; i < missingMints.length; i += BATCH_SIZE) {
    const batch = missingMints.slice(i, i + BATCH_SIZE);
    console.log(`📦 Processing batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(missingMints.length / BATCH_SIZE)}...`);
    
    for (const nft of batch) {
      try {
        const ownerAddress = nft.owner_address.toLowerCase();
        
        // Get or create user
        const userId = await getOrCreateUser(ownerAddress);
        
        if (!userId && !DRY_RUN) {
          skipped++;
          continue;
        }
        
        const activityData = {
          activity_type: 'mint',
          user_id: userId,
          from_address: ownerAddress,
          collection_address: nft.collection_address.toLowerCase(),
          token_id: nft.token_id,
          nft_name: nft.name || `NFT #${nft.token_id}`,
          nft_image_url: nft.image_url || '',
          is_read: true, // Don't create new notifications for old mints
          created_at: nft.created_at || new Date().toISOString(),
          currency: 'G',
        };
        
        if (DRY_RUN) {
          console.log(`   [DRY RUN] Would create mint activity for ${nft.collection_address}/${nft.token_id}`);
          created++;
        } else {
          const { error: insertError } = await supabase
            .from('activities')
            .insert(activityData);
          
          if (insertError) {
            if (insertError.message.includes('duplicate')) {
              console.log(`   ⏭️ Skipped (duplicate): ${nft.collection_address}/${nft.token_id}`);
              skipped++;
            } else {
              console.log(`   ❌ Error: ${nft.collection_address}/${nft.token_id} - ${insertError.message}`);
              errors++;
            }
          } else {
            console.log(`   ✅ Created: ${nft.collection_address}/${nft.token_id}`);
            created++;
          }
        }
      } catch (e) {
        console.log(`   ❌ Exception for ${nft.collection_address}/${nft.token_id}: ${e.message}`);
        errors++;
      }
    }
    
    // Small delay between batches to avoid rate limits
    if (i + BATCH_SIZE < missingMints.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  
  console.log('');
  console.log('📊 Backfill Summary');
  console.log('==================');
  console.log(`   ✅ Created: ${created}`);
  console.log(`   ⏭️ Skipped: ${skipped}`);
  console.log(`   ❌ Errors: ${errors}`);
  console.log(`   📦 Total processed: ${missingMints.length}`);
  
  if (DRY_RUN) {
    console.log('');
    console.log('💡 This was a DRY RUN. Run without --dry-run to apply changes.');
  }
}

// Also backfill for a specific user if provided
async function backfillForUser(walletAddress) {
  console.log(`\n🔍 Checking mint activities for specific user: ${walletAddress}`);
  
  const normalizedAddress = walletAddress.toLowerCase();
  
  // First, get all LUMIO factory collections
  const { data: lumioCollections, error: collectionsError } = await supabase
    .from('user_contracts')
    .select('contract_address');
  
  if (collectionsError) {
    console.error('❌ Error fetching LUMIO collections:', collectionsError);
    return;
  }
  
  const lumioAddresses = new Set(
    lumioCollections.map(c => c.contract_address?.toLowerCase()).filter(Boolean)
  );
  
  console.log(`   Found ${lumioAddresses.size} LUMIO factory collections`);
  
  // Get NFTs owned by this user
  const { data: userNfts, error: nftError } = await supabase
    .from('nft_metadata')
    .select('collection_address, token_id, name, image_url, created_at')
    .ilike('owner_address', normalizedAddress);
  
  if (nftError) {
    console.error('❌ Error fetching user NFTs:', nftError);
    return;
  }
  
  // Filter to only LUMIO factory NFTs
  const lumioUserNfts = userNfts.filter(nft => 
    lumioAddresses.has(nft.collection_address?.toLowerCase())
  );
  
  console.log(`   Found ${lumioUserNfts.length} LUMIO NFTs owned by this user (out of ${userNfts.length} total)`);
  
  // Get existing mint activities for this user
  const { data: existingMints, error: mintError } = await supabase
    .from('activities')
    .select('collection_address, token_id')
    .eq('activity_type', 'mint')
    .ilike('from_address', normalizedAddress);
  
  if (mintError) {
    console.error('❌ Error fetching existing mints:', mintError);
    return;
  }
  
  console.log(`   Found ${existingMints.length} existing mint activity records`);
  
  const existingMintKeys = new Set(
    existingMints.map(m => `${m.collection_address?.toLowerCase()}-${m.token_id}`)
  );
  
  const missingMints = lumioUserNfts.filter(nft => {
    const key = `${nft.collection_address?.toLowerCase()}-${nft.token_id}`;
    return !existingMintKeys.has(key);
  });
  
  console.log(`   Missing mint activities: ${missingMints.length}`);
  
  if (missingMints.length > 0) {
    console.log('   Missing mints (LUMIO collections only):');
    for (const nft of missingMints) {
      console.log(`     - ${nft.collection_address}/${nft.token_id} (${nft.name || 'Unnamed'})`);
    }
  }
  
  return missingMints;
}

// Main execution
async function main() {
  // Check for specific user argument
  const userArg = process.argv.find(arg => arg.startsWith('--user='));
  if (userArg) {
    const walletAddress = userArg.split('=')[1];
    await backfillForUser(walletAddress);
    return;
  }
  
  // Full backfill
  await backfillMintActivities();
}

main().catch(console.error);
