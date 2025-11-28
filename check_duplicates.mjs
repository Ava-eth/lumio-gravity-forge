import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

console.log('🔍 Checking for duplicates in nft_metadata...\n');

// Check nft_metadata - fetch all and check in memory
const { data: nftData, error: nftQueryError } = await supabase
  .from('nft_metadata')
  .select('collection_address, token_id, owner_address, metadata_uri, is_listed, created_at')
  .order('created_at', { ascending: false });

if (nftQueryError) {
  console.error('Error querying nft_metadata:', nftQueryError);
} else {
  console.log(`Total nft_metadata rows: ${nftData?.length || 0}`);
  
  // Check for duplicates manually
  const seen = new Map();
  const duplicates = [];
  
  for (const row of nftData || []) {
    const key = `${row.collection_address}-${row.token_id}`;
    if (seen.has(key)) {
      duplicates.push({
        key,
        duplicate: row,
        original: seen.get(key)
      });
    } else {
      seen.set(key, row);
    }
  }
  
  console.log(`Found ${duplicates.length} duplicate rows in nft_metadata`);
  if (duplicates.length > 0) {
    console.log('\n⚠️  Duplicate pairs:');
    duplicates.slice(0, 5).forEach(dup => {
      console.log(`\nKey: ${dup.key}`);
      console.log('Original:', dup.original.created_at, 'is_listed:', dup.original.is_listed);
      console.log('Duplicate:', dup.duplicate.created_at, 'is_listed:', dup.duplicate.is_listed);
    });
  }
}

console.log('\n🔍 Checking for duplicates in marketplace_items...\n');

// Check marketplace_items duplicates - use correct column names
const { data: marketplaceData, error: marketplaceError } = await supabase
  .from('marketplace_items')
  .select('contract_address, token_id, is_active, seller_wallet_address, price, nft_id, created_at')
  .order('created_at', { ascending: false });

if (marketplaceError) {
  console.error('Error querying marketplace_items:', marketplaceError);
} else {
  console.log(`Total marketplace_items rows: ${marketplaceData?.length || 0}`);
  
  // Check for duplicates
  const activeMap = new Map();
  const inactiveMap = new Map();
  const activeDuplicates = [];
  const inactiveDuplicates = [];
  
  for (const row of marketplaceData || []) {
    const key = `${row.contract_address}-${row.token_id}`;
    
    if (row.is_active) {
      if (activeMap.has(key)) {
        activeDuplicates.push({
          key,
          duplicate: row,
          original: activeMap.get(key)
        });
      } else {
        activeMap.set(key, row);
      }
    } else {
      if (inactiveMap.has(key)) {
        inactiveDuplicates.push({
          key,
          duplicate: row,
          original: inactiveMap.get(key)
        });
      } else {
        inactiveMap.set(key, row);
      }
    }
  }
  
  console.log(`Found ${activeDuplicates.length} duplicate ACTIVE listings`);
  if (activeDuplicates.length > 0) {
    console.log('\n⚠️  Active duplicates (should not exist due to UNIQUE constraint):');
    activeDuplicates.slice(0, 5).forEach(dup => {
      console.log(`\nKey: ${dup.key}`);
      console.log('Original:', dup.original.nft_id, dup.original.created_at);
      console.log('Duplicate:', dup.duplicate.nft_id, dup.duplicate.created_at);
    });
  }
  
  console.log(`\nFound ${inactiveDuplicates.length} duplicate INACTIVE listings`);
  if (inactiveDuplicates.length > 0) {
    console.log('\nSample inactive duplicates:');
    inactiveDuplicates.slice(0, 3).forEach(dup => {
      console.log(`Key: ${dup.key} - ${dup.original.nft_id} vs ${dup.duplicate.nft_id}`);
    });
  }
}

// Get total counts
console.log('\n📊 Total record counts:\n');

const { count: nftMetadataCount } = await supabase
  .from('nft_metadata')
  .select('*', { count: 'exact', head: true });

const { count: marketplaceCount } = await supabase
  .from('marketplace_items')
  .select('*', { count: 'exact', head: true });

const { count: activeMarketplaceCount } = await supabase
  .from('marketplace_items')
  .select('*', { count: 'exact', head: true })
  .eq('is_active', true);

console.log(`nft_metadata: ${nftMetadataCount} rows`);
console.log(`marketplace_items: ${marketplaceCount} rows (${activeMarketplaceCount} active)`);
