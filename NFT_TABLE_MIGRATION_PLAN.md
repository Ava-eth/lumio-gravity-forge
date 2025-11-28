# NFT Table Migration Plan

## Executive Summary

**Objective**: Remove the unused `nfts` table and migrate all references to use `nft_metadata` table.

**Current Status**:
- ✅ `nft_metadata`: 52 rows, **0 duplicates** (UNIQUE constraint working)
- ✅ `marketplace_items`: 14 rows (10 active), **0 duplicate active listings**
- ❌ `nfts` table: Empty but still referenced in **10 locations across 7 files**

## Database Analysis

### nft_metadata Table (ACTIVE - Blockchain Synced)
```sql
CREATE TABLE nft_metadata (
  id UUID PRIMARY KEY,
  collection_address TEXT NOT NULL,
  token_id BIGINT NOT NULL,
  owner_address TEXT NOT NULL,
  name TEXT,
  description TEXT,
  image_url TEXT,
  price NUMERIC DEFAULT 0,
  metadata_uri TEXT,
  attributes JSONB DEFAULT '[]'::jsonb,
  is_listed BOOLEAN DEFAULT false,
  last_synced_at TIMESTAMP WITH TIME ZONE,
  chain_id INTEGER DEFAULT 1625,
  created_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE,
  
  UNIQUE(collection_address, token_id) -- ✅ Working correctly
);
```

**Key Features**:
- Blockchain-synced (collection_address + token_id as composite key)
- UNIQUE constraint prevents duplicates ✅
- Actively used by event listeners and sync scripts
- 52 rows, no duplicates

### nfts Table (LEGACY - UUID Based)
```sql
CREATE TABLE nfts (
  id UUID PRIMARY KEY,
  creator_id UUID REFERENCES users(id),
  owner_id UUID REFERENCES users(id),
  name TEXT,
  description TEXT,
  image_url TEXT,
  attributes JSONB,
  contract_address TEXT,
  metadata_uri TEXT,
  price NUMERIC,
  is_minted BOOLEAN,
  token_id BIGINT,
  mint_tx_hash TEXT,
  -- No blockchain sync, no UNIQUE constraint on contract+token
);
```

**Key Issues**:
- Off-chain UUID-based design (not blockchain-aligned)
- No UNIQUE constraint on (contract_address, token_id)
- **EMPTY** - not used for Lumio Factory NFTs
- Referenced in 10 locations but never populated
- Foreign key constraint from `marketplace_items.nft_id`

### marketplace_items Table
```sql
CREATE TABLE marketplace_items (
  id UUID PRIMARY KEY,
  nft_id UUID REFERENCES nfts(id), -- ❌ Points to empty nfts table
  seller_wallet_address TEXT,
  price NUMERIC,
  is_active BOOLEAN,
  token_id BIGINT,
  contract_address TEXT,
  
  -- Partial UNIQUE constraint (only on active listings)
  CONSTRAINT idx_marketplace_items_active_listing 
    UNIQUE(token_id, contract_address) WHERE is_active = true
);
```

**Current State**:
- 14 rows (10 active, 4 inactive)
- 0 duplicate active listings ✅
- 1 duplicate inactive listing (token 0, null nft_id) - acceptable
- nft_id column populated by trigger BUT nfts table is empty

## Code References to nfts Table

### 1. useRealNFTMinting.ts (2 references)
**Lines 169, 248**
```typescript
// After minting, stores NFT data
await supabase.from('nfts').insert({
  creator_id: userData.id,
  owner_id: userData.id,
  name, description, image_url,
  contract_address, token_id, metadata_uri,
  price, is_minted: true, mint_tx_hash
});
```

**Migration Strategy**: Change to `nft_metadata` with field mapping:
- creator_id → ❌ Remove (not in nft_metadata)
- owner_id → owner_address (wallet address, not UUID)
- is_minted → ❌ Remove (all nft_metadata are minted)
- Use UPSERT to handle duplicates

### 2. useContractSync.ts (3 references)
**Lines 88, 127, 196**
```typescript
// Syncs NFTs from blockchain
const { data: existing } = await supabase
  .from('nfts')
  .select('id, owner_id')
  .eq('contract_address', contractAddress)
  .eq('token_id', tokenId);
```

**Migration Strategy**: Change to `nft_metadata`:
- Query by collection_address + token_id
- Use owner_address instead of owner_id
- Use UPSERT for all inserts

### 3. NFTMetadataUpload.tsx (1 reference)
**Line 106**
```typescript
await supabase.from('nfts').insert({...});
```

**Migration Strategy**: Change to `nft_metadata` with proper field mapping.

### 4. useMarketplaceNFTs.ts (1 reference)
**Line 50**
```typescript
.from('marketplace_items')
.select('*, nft:nfts(*)')
```

**Migration Strategy**: 
- Remove nfts join (nfts table is empty)
- Fetch NFT data from nft_metadata using token_id + contract_address

### 5. LiveMintInterface.tsx (1 reference)
**Line 149**
```typescript
await supabase.from('nfts').insert({...});
```

**Migration Strategy**: Change to `nft_metadata`.

### 6. useFollowedContent.ts (1 reference)
**Line 30**
```typescript
.from('nfts')
.select('*')
```

**Migration Strategy**: Change to `nft_metadata`.

### 7. useLike.ts (1 reference)
**Line 74**
```typescript
.from('nfts')
.select('likes')
```

**Migration Strategy**: 
- nft_metadata doesn't have likes column
- Need to check if likes feature is used
- May need separate likes table or remove feature

## Migration Steps

### Phase 1: Analyze Dependencies ✅ COMPLETE
- [x] Check for duplicates in nft_metadata (0 found ✅)
- [x] Check for duplicates in marketplace_items (0 active ✅)
- [x] Find all code references (10 locations in 7 files)
- [x] Document field mapping requirements

### Phase 2: Fix marketplace_items Foreign Key
**Priority**: HIGH

**Current Issue**: 
```sql
marketplace_items.nft_id REFERENCES nfts(id) -- Points to empty table
```

**Solution**: 
1. Remove nft_id column from marketplace_items
2. Use (contract_address, token_id) as primary reference
3. marketplace_items already has these columns ✅
4. Update queries to NOT use nft_id

**Migration SQL**:
```sql
-- Step 1: Make nft_id nullable (allow existing records)
ALTER TABLE marketplace_items ALTER COLUMN nft_id DROP NOT NULL;

-- Step 2: Drop foreign key constraint
ALTER TABLE marketplace_items DROP CONSTRAINT marketplace_items_nft_id_fkey;

-- Step 3: Remove nft_id column after code is updated
-- (Do this AFTER Phase 3 is complete)
-- ALTER TABLE marketplace_items DROP COLUMN nft_id;
```

### Phase 3: Update Code References
**Priority**: HIGH

Update all 10 locations to use `nft_metadata`:

#### 3.1. useRealNFTMinting.ts
```typescript
// OLD
await supabase.from('nfts').insert({
  creator_id: userData.id,
  owner_id: userData.id,
  name, description, image_url,
  contract_address, token_id, metadata_uri,
  price, is_minted: true, mint_tx_hash
});

// NEW
await supabase.from('nft_metadata').upsert({
  collection_address: contract_address.toLowerCase(),
  token_id: tokenId,
  owner_address: address.toLowerCase(),
  name, description, image_url,
  metadata_uri, price,
  is_listed: false,
  last_synced_at: new Date().toISOString()
}, {
  onConflict: 'collection_address,token_id'
});
```

#### 3.2. useContractSync.ts
```typescript
// OLD
const { data: existing } = await supabase
  .from('nfts')
  .select('id, owner_id')
  .eq('contract_address', contractAddress)
  .eq('token_id', tokenId);

// NEW
const { data: existing } = await supabase
  .from('nft_metadata')
  .select('id, owner_address')
  .eq('collection_address', contractAddress.toLowerCase())
  .eq('token_id', tokenId)
  .maybeSingle();
```

#### 3.3. useMarketplaceNFTs.ts
```typescript
// OLD
.from('marketplace_items')
.select('*, nft:nfts(*)')

// NEW
.from('marketplace_items')
.select('*')

// Then fetch NFT data separately:
const { data: nftData } = await supabase
  .from('nft_metadata')
  .eq('collection_address', item.contract_address)
  .eq('token_id', item.token_id)
  .single();
```

#### 3.4. useLike.ts
**Issue**: nft_metadata doesn't have likes column

**Options**:
A. Create separate `nft_likes` table (recommended):
```sql
CREATE TABLE nft_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_address TEXT NOT NULL,
  token_id BIGINT NOT NULL,
  user_id UUID REFERENCES users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(collection_address, token_id, user_id)
);
```

B. Add likes column to nft_metadata (not recommended - denormalized)

C. Remove likes feature (simplest if not used)

### Phase 4: Remove nfts Table
**Priority**: MEDIUM (after Phase 2-3)

```sql
-- Drop the empty nfts table
DROP TABLE IF EXISTS nfts CASCADE;
```

**Checklist before dropping**:
- [ ] All code references updated to use nft_metadata
- [ ] marketplace_items.nft_id column removed
- [ ] All tests passing
- [ ] Production verification

### Phase 5: Optimize nft_metadata
**Priority**: LOW (after cleanup)

- Add missing indexes if needed
- Update RLS policies
- Add triggers for updated_at

## Risk Assessment

### Low Risk ✅
- nft_metadata has 0 duplicates
- marketplace_items has 0 duplicate active listings
- nfts table is EMPTY (no data loss)

### Medium Risk ⚠️
- marketplace_items has FK to nfts (needs careful migration)
- 10 code references need updating (but all follow similar patterns)

### High Risk ❌
- None identified

## Testing Strategy

### 1. Pre-Migration Tests
- [x] Verify nft_metadata has no duplicates ✅
- [x] Verify marketplace_items has no duplicate active listings ✅
- [x] Verify nfts table is empty ✅

### 2. Migration Tests
- [ ] Test each code update independently
- [ ] Verify UPSERT behavior (should not create duplicates)
- [ ] Test marketplace queries after removing nft_id
- [ ] Test minting flow with new nft_metadata inserts

### 3. Post-Migration Tests
- [ ] Verify no broken queries
- [ ] Verify marketplace display
- [ ] Verify NFT minting flow
- [ ] Verify profile page NFT display
- [ ] Check for any remaining nfts table references

## Timeline Estimate

- **Phase 1**: ✅ COMPLETE (30 minutes)
- **Phase 2**: 1 hour (FK migration + testing)
- **Phase 3**: 2-3 hours (update 10 code locations + testing)
- **Phase 4**: 30 minutes (drop table after verification)
- **Phase 5**: 1 hour (optimizations)

**Total**: 5-6 hours

## Next Steps

1. ✅ **DONE**: Analyze current state and document plan
2. **START HERE**: Begin Phase 2 (Fix marketplace_items FK)
3. Then: Phase 3 (Update code references one file at a time)
4. Then: Phase 4 (Remove nfts table)
5. Finally: Phase 5 (Optimizations)

## Notes

- All inserts to nft_metadata should use UPSERT with `onConflict: 'collection_address,token_id'`
- Always lowercase contract addresses for consistency
- marketplace_items already has token_id + contract_address, no data loss
- Consider creating nft_likes table if likes feature is actively used
