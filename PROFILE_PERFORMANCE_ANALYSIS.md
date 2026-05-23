# Profile Page Performance Analysis

## Issue
Profile page is taking longer to load than expected.

## Investigation Results

### Data Fetching Hooks (All Executed on Page Load)

The Profile page makes **multiple parallel queries** on initial load:

#### 1. **User Profile Data**
- `useUserDataByWallet(targetAddress)` - User profile info
- `useQuery` for `.g` domain name (if user has domain)
- **Impact**: ~200-500ms (fast, cached)

#### 2. **User Stats**
- `useUserStats(targetAddress)` - Follower counts, stats
- **Impact**: ~300-500ms

#### 3. **User Contracts** ⚠️ POTENTIAL BOTTLENECK
```typescript
const { data: profileContracts = [], isLoading: isLoadingContracts } = useQuery({
  queryKey: ["user-contracts", targetAddress],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("get_user_contracts_with_stats", { 
      user_wallet: targetAddress 
    });
    return data || [];
  },
  enabled: !!targetAddress,
});
```
- **RPC Function**: `get_user_contracts_with_stats`
- **Impact**: ~500-2000ms (depends on number of contracts)
- **Issue**: This RPC might be doing complex aggregations

#### 4. **NFT Counts per Contract** ⚠️ POTENTIAL BOTTLENECK
```typescript
const { data: nftCounts = {} } = useQuery({
  queryKey: ["contract-nft-counts", targetAddress, profileContracts],
  queryFn: async () => {
    const counts: Record<string, number> = {};
    for (const contract of profileContracts) {
      const { count, error } = await supabase
        .from("nft_metadata")
        .select("*", { count: "exact", head: true })
        .eq("collection_address", contract.contract_address.toLowerCase());
      counts[contract.contract_address.toLowerCase()] = count;
    }
    return counts;
  },
  enabled: profileContracts.length > 0,
});
```
- **Issue**: **Sequential queries** - one per contract!
- **Impact**: ~100-300ms × number of contracts
- **Example**: 10 contracts = 1-3 seconds!

#### 5. **Collection Volumes** ⚠️ SIMILAR ISSUE
```typescript
const { data: collectionVolumes = {} } = useQuery({
  queryKey: ["collection-volumes", targetAddress, profileContracts],
  queryFn: async () => {
    const addresses = profileContracts.map((c: any) => c.contract_address.toLowerCase());
    const { data, error } = await supabase
      .from("marketplace_collections")
      .select("collection_address, total_volume")
      .in("collection_address", addresses);
    // ...
  },
  enabled: profileContracts.length > 0,
});
```
- **Impact**: ~300-800ms (single query with IN clause - better!)

#### 6. **Portfolio Value** ⚠️ POTENTIAL BOTTLENECK
```typescript
const { totalValue: portfolioValue, nftCount: portfolioNftCount, isLoading: isLoadingPortfolio } 
  = useNFTPortfolioValue(targetAddress);
```
- **Unknown complexity** - need to check this hook
- **Impact**: Unknown

#### 7. **LP Balance**
```typescript
const { data: lpBalanceData, isLoading: isLoadingLP } = useLPBalance(targetAddress);
```
- **External API**: Railway API
- **Impact**: ~200-500ms

#### 8. **User Activities** (Lazy - only when tab active)
- Only loads when "Activity" tab is clicked
- **Impact**: Minimal on initial load

#### 9. **NFT Data** (Lazy - only when "NFTs" tab active)
```typescript
const { data: enrichedNFTsFast = [], isLoading: isLoadingEnrichedFast, refetch } 
  = useUserNFTsEnrichedFast(targetAddress, { enabled: activeTab === 'nfts' });
```
- **Query**: `nft_enriched_view` with complex joins
- **Impact**: ~500-2000ms (depends on NFT count)
- **Good**: Lazy loaded only when tab is active

#### 10. **Marketplace Listings** (Lazy - only when "Listed" tab active)
```typescript
const { listings, auctions, loading, refetch } 
  = useUserMarketplaceListings(targetAddress, { enabled: activeTab === 'listed' || activeTab === 'offers' });
```
- **Impact**: Minimal on initial load (lazy)

---

## Performance Bottlenecks Identified

### 🔴 CRITICAL: NFT Counts Loop (Sequential Queries)

**Current Code**:
```typescript
for (const contract of profileContracts) {
  const { count } = await supabase
    .from("nft_metadata")
    .select("*", { count: "exact", head: true })
    .eq("collection_address", contract.contract_address.toLowerCase());
  counts[contract.contract_address.toLowerCase()] = count;
}
```

**Problem**: 
- Sequential queries (waits for each to complete)
- 10 contracts = 10 separate database round trips
- Total time: ~1-3 seconds

**Solution**: Use a single aggregation query
```typescript
const { data } = await supabase
  .from("nft_metadata")
  .select("collection_address")
  .in("collection_address", addresses.map(a => a.toLowerCase()));

// Count in JavaScript or use RPC function
const counts = data.reduce((acc, row) => {
  acc[row.collection_address] = (acc[row.collection_address] || 0) + 1;
  return acc;
}, {});
```

### 🟡 MEDIUM: get_user_contracts_with_stats RPC

**Need to check**: What does this RPC function do?
- If it's doing complex aggregations, it might be slow
- Should be optimized or cached

### 🟡 MEDIUM: nft_enriched_view Query

**Current View**:
```sql
CREATE VIEW nft_enriched_view AS
SELECT 
  nm.*,
  -- Multiple LEFT JOINs
  LEFT JOIN user_contracts uc ON ...
  LEFT JOIN external_marketplace_items em ON ...
  LEFT JOIN marketplace_items mi ON ...
```

**Potential Issues**:
1. **No indexes** on join columns
2. **Multiple LEFT JOINs** can be slow
3. **View doesn't use materialized view** (computed on every query)

**Check**:
- Are there indexes on `nft_metadata.collection_address`?
- Are there indexes on `nft_metadata.owner_address`?
- Are there indexes on `marketplace_items.contract_address` and `token_id`?

### 🟢 LOW: Portfolio Value Hook

Need to check `useNFTPortfolioValue` implementation.

---

## Recommended Fixes

### Fix 1: Optimize NFT Counts Query (IMMEDIATE)

**Replace sequential loop with single aggregated query**:

```typescript
const { data: nftCounts = {} } = useQuery({
  queryKey: ["contract-nft-counts", targetAddress, profileContracts],
  queryFn: async () => {
    if (!profileContracts || profileContracts.length === 0) return {};
    
    const addresses = profileContracts.map((c: any) => c.contract_address.toLowerCase());
    
    // Single query with aggregation
    const { data, error } = await supabase
      .rpc('get_nft_counts_by_collection', { collection_addresses: addresses });
    
    if (error) {
      console.error("Error fetching NFT counts:", error);
      return {};
    }
    
    // Convert array to object
    const counts: Record<string, number> = {};
    for (const item of data || []) {
      counts[item.collection_address.toLowerCase()] = item.count;
    }
    return counts;
  },
  enabled: profileContracts.length > 0,
});
```

**Create RPC function**:
```sql
CREATE OR REPLACE FUNCTION get_nft_counts_by_collection(collection_addresses text[])
RETURNS TABLE(collection_address text, count bigint)
LANGUAGE sql
STABLE
AS $$
  SELECT 
    LOWER(collection_address) as collection_address,
    COUNT(*) as count
  FROM nft_metadata
  WHERE LOWER(collection_address) = ANY(collection_addresses)
  GROUP BY LOWER(collection_address);
$$;
```

**Impact**: Reduces 10 queries to 1 query = **~2 seconds saved**

### Fix 2: Add Database Indexes (IMMEDIATE)

```sql
-- Index for nft_enriched_view joins
CREATE INDEX IF NOT EXISTS idx_nft_metadata_owner_address 
ON nft_metadata(LOWER(owner_address));

CREATE INDEX IF NOT EXISTS idx_nft_metadata_collection_address 
ON nft_metadata(LOWER(collection_address));

CREATE INDEX IF NOT EXISTS idx_marketplace_items_contract_token 
ON marketplace_items(contract_address, token_id) 
WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_external_marketplace_items_contract_token 
ON external_marketplace_items(collection_address, token_id) 
WHERE is_active = true;

-- Index for user contracts query
CREATE INDEX IF NOT EXISTS idx_user_contracts_user_wallet 
ON user_contracts(LOWER(user_wallet));
```

**Impact**: **~500ms-1s saved** on view queries

### Fix 3: Cache User Stats (MEDIUM PRIORITY)

Create a materialized view or cached table for user stats:

```sql
CREATE MATERIALIZED VIEW user_stats_cache AS
SELECT 
  wallet_address,
  (SELECT COUNT(*) FROM nft_metadata WHERE owner_address = wallet_address) as nft_count,
  (SELECT COUNT(*) FROM user_contracts WHERE user_wallet = wallet_address) as collection_count,
  (SELECT COUNT(*) FROM follows WHERE followed_id = wallet_address) as follower_count,
  (SELECT COUNT(*) FROM follows WHERE follower_id = wallet_address) as following_count,
  NOW() as last_updated
FROM users;

CREATE UNIQUE INDEX ON user_stats_cache(wallet_address);

-- Refresh periodically (every 5 minutes)
CREATE OR REPLACE FUNCTION refresh_user_stats_cache()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY user_stats_cache;
END;
$$;
```

**Impact**: **~300-500ms saved** on stats queries

### Fix 4: Lazy Load More Data (IMMEDIATE)

Move non-critical data to lazy load:

```typescript
// Only load when "Collections" tab is active
const { data: nftCounts = {} } = useQuery({
  queryKey: ["contract-nft-counts", targetAddress, profileContracts],
  queryFn: async () => { /* ... */ },
  enabled: profileContracts.length > 0 && activeTab === 'collections', // ✅ Add this
});

const { data: collectionVolumes = {} } = useQuery({
  queryKey: ["collection-volumes", targetAddress, profileContracts],
  queryFn: async () => { /* ... */ },
  enabled: profileContracts.length > 0 && activeTab === 'collections', // ✅ Add this
});
```

**Impact**: **~1-2 seconds saved** on initial load

---

## Summary

### Current Load Time Estimate
- User profile: ~300ms
- User stats: ~500ms
- User contracts: ~1000ms
- NFT counts (sequential): ~2000ms ⚠️
- Collection volumes: ~500ms
- Portfolio value: ~500ms
- LP balance: ~300ms
- **Total: ~5-6 seconds**

### After Optimizations
- User profile: ~300ms
- User stats: ~200ms (cached)
- User contracts: ~800ms (indexed)
- NFT counts (single query): ~300ms ✅
- Collection volumes: ~300ms (lazy)
- Portfolio value: ~500ms
- LP balance: ~300ms
- **Total: ~2-3 seconds** ✅

### Expected Improvement
**~50-60% faster** (5-6s → 2-3s)

---

## Next Steps

1. ✅ Create RPC function for NFT counts aggregation
2. ✅ Add database indexes
3. ✅ Implement lazy loading for collection data
4. ⏳ Check `useNFTPortfolioValue` implementation
5. ⏳ Check `get_user_contracts_with_stats` RPC function
6. ⏳ Consider materialized view for user stats
