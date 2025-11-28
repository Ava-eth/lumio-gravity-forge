# Profile Page Analysis & Enhancement Opportunities

## Current Data Sources

### 1. **User Profile Data**
**Source:** Supabase `users` table  
**Hook:** `useUserDataByWallet()`  
**Data:**
- Display name, bio, avatar, banner
- Social links (website, Twitter, Instagram)
- Verification status (has_g_domain, has_discord, has_galxe_passport)
- Follower/following counts

**Performance:** ⚡ Fast (database query)

---

### 2. **NFTs Tab** (Wallet NFTs)
**Primary Source:** Blockchain via indexer + Supabase fallback  
**Hooks:**
- `useWalletNFTs()` - Legacy blockchain scanner
- `useUserNFTsEnriched()` - Database enriched data
- `useUserNFTsEnrichedFast()` - Fast database query

**Data Fetched:**
- NFT metadata (name, description, image, attributes)
- Token ID, contract address
- Owner address

**Blockchain Calls:**
1. `ownerOf(tokenId)` - For each NFT to verify ownership
2. `tokenURI(tokenId)` - Metadata URI resolution
3. HTTP fetch to IPFS/metadata URLs

**Performance Issues:** 
- 🐌 **SLOW** - Multiple RPC calls per NFT (ownerOf + tokenURI)
- 🐌 Metadata fetching from IPFS can timeout
- 🐌 No pagination - loads all NFTs at once

**Current Enhancement:**
- Uses 3-tier caching: IndexedDB → Supabase → Blockchain
- `useUserNFTsEnrichedFast()` prioritizes database

---

### 3. **Listed Tab** (Marketplace Listings)
**Source:** Mixed (Database + Blockchain fallback)  
**Hook:** `useUserMarketplaceListings()`

**Data Fetched:**
- Active listings from `marketplace_items` table
- NFT metadata from database or blockchain
- Price, listing status

**Blockchain Calls:**
1. `tokenURI(tokenId)` - If metadata missing in DB
2. HTTP fetch to IPFS

**Performance:** ⚡ Mostly fast (database), occasional slow metadata fetch

---

### 4. **Collections Tab**
**Source:** Supabase `user_contracts` table  
**Hook:** `useUserContracts()`

**Data Fetched:**
- Collection name, symbol, contract address
- Max supply, mint price, public/private status
- Synced NFT count

**Blockchain Calls:** ❌ None (pure database)

**Performance:** ⚡ Very fast

---

### 5. **Activity Tab**
**Source:** Supabase `activities` table  
**Query:** Direct Supabase query

**Data Fetched:**
- Activity type (mint, list, sale, transfer, etc.)
- Transaction hash, timestamp
- Associated NFT/collection data

**Blockchain Calls:** ❌ None (pure database)

**Performance:** ⚡ Fast

---

### 6. **Stats Cards** (Top Section)
**Source:** Supabase `user_stats` table  
**Hook:** `useUserStats()`

**Data Displayed:**
- Total NFTs owned
- Collections created
- Total sales
- Followers

**Blockchain Calls:** ❌ None (pure database)

**Performance:** ⚡ Very fast

---

## Performance Bottlenecks

### Critical Issues:

1. **NFTs Tab - Blockchain Dependency**
   - **Problem:** `useWalletNFTs()` calls `ownerOf()` for every collection's every token
   - **Impact:** 50+ NFTs = 100+ RPC calls = 10-30 seconds load time
   - **Solution Attempted:** `useUserNFTsEnrichedFast()` but still falls back to blockchain

2. **Metadata Resolution**
   - **Problem:** IPFS gateways timeout frequently
   - **Impact:** NFTs show without images even if blockchain data loads
   - **Solution Needed:** Cached metadata service, multiple gateway fallbacks

3. **No Pagination**
   - **Problem:** All NFTs load at once
   - **Impact:** Users with 100+ NFTs see blank page for 30+ seconds
   - **Solution Needed:** Virtual scrolling or pagination

---

## Enhancement Recommendations

### High Priority (Performance)

#### 1. **Full Database-First Architecture**
```typescript
// Current: Blockchain → Database fallback
// Proposed: Database → Blockchain sync in background

// Step 1: Background indexer keeps nft_metadata table updated
// Step 2: Profile page ONLY queries database
// Step 3: Manual "Refresh" button triggers blockchain sync
```

**Benefits:**
- Instant page load (<500ms)
- No RPC rate limiting issues
- Better UX

**Implementation:**
- Enhance existing event listener (`useMarketplaceEventListener`) to index ALL NFTs, not just listings
- Add background job to sync user NFT ownership periodically
- Store metadata in `nft_metadata` table with CDN URLs

---

#### 2. **Metadata CDN/Proxy**
```typescript
// Current: Direct IPFS gateway calls
// Proposed: Supabase Edge Function as proxy + cache

// Edge Function: /functions/v1/nft-metadata/:hash
// - Check cache first
// - Try multiple IPFS gateways in parallel
// - Cache successful responses
// - Return CDN URL for images
```

**Benefits:**
- Faster metadata loading
- Gateway failover
- Reduced client-side requests

---

#### 3. **Virtual Scrolling / Infinite Scroll**
```typescript
// Replace:
{walletNFTs.map(nft => <ProfileNFTCard />)}

// With:
<VirtualList 
  items={walletNFTs}
  itemHeight={320}
  renderItem={nft => <ProfileNFTCard />}
  batchSize={20}
/>
```

**Benefits:**
- Only render visible NFTs
- Smooth scrolling for large collections
- Memory efficient

---

### Medium Priority (Features)

#### 4. **Real-time Updates**
```typescript
// Add Supabase realtime subscriptions
useEffect(() => {
  const channel = supabase
    .channel('user-nfts')
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'nft_metadata',
      filter: `owner_address=eq.${address}`
    }, () => {
      queryClient.invalidateQueries(['user-nfts']);
    })
    .subscribe();
  
  return () => channel.unsubscribe();
}, [address]);
```

**Benefits:**
- Auto-updates when NFTs are bought/sold
- No manual refresh needed

---

#### 5. **Filter & Sort Options**
- Filter by collection
- Sort by: Recently acquired, Price, Rarity
- Search by name/ID

---

#### 6. **Grid/List View Toggle**
- Compact list view for large collections
- Current card grid for small collections

---

### Low Priority (Polish)

#### 7. **Loading Skeletons**
Replace spinners with content-shaped skeletons for better perceived performance

#### 8. **NFT Preview Modal**
Quick view modal without navigating away from profile

#### 9. **Bulk Actions** (Own Profile Only)
- List multiple NFTs at once
- Batch transfer

---

## Current Data Flow

```
User Profile Page Load
↓
1. Fetch user data (Supabase) ← FAST ✅
↓
2. Fetch collections (Supabase) ← FAST ✅
↓
3. Fetch NFTs:
   ├─ Try useUserNFTsEnrichedFast (Supabase) ← FAST ✅
   ├─ If empty, try useUserNFTsEnriched (Supabase + indexer) ← MEDIUM ⚠️
   └─ If still empty, fall back to useWalletNFTs (Blockchain) ← SLOW ❌
       ├─ For each collection:
       │  ├─ Call tokenCounter() → RPC call
       │  └─ For each token:
       │     ├─ Call ownerOf(tokenId) → RPC call
       │     ├─ If owner matches:
       │     │  ├─ Call tokenURI(tokenId) → RPC call
       │     │  └─ Fetch metadata from IPFS → HTTP call
       │     └─ Parse & cache
       └─ Render

Total: 1-5 seconds (cached) | 10-60 seconds (blockchain) | 1-3 seconds (hybrid)
```

---

## Recommended Implementation Priority

### Phase 1: Quick Wins (1-2 days)
1. ✅ Add loading skeletons
2. ✅ Implement virtual scrolling
3. ✅ Add collection filter dropdown

### Phase 2: Performance (3-5 days)
1. 🔧 Metadata CDN proxy via Edge Function
2. 🔧 Background NFT indexer (extend event listener)
3. 🔧 Database-first architecture

### Phase 3: Features (2-3 days)
1. 🆕 Real-time subscriptions
2. 🆕 Advanced filters & sort
3. 🆕 Grid/list view toggle

---

## Key Metrics to Track

**Before Optimization:**
- Average page load: 15-30 seconds
- RPC calls per page: 100-500
- User bounce rate: High

**After Optimization (Target):**
- Average page load: <2 seconds
- RPC calls per page: 0-5
- User bounce rate: Low

---

## Summary

**Current State:**
- ✅ Collections tab is fast (database-only)
- ✅ Listed tab is fast (database + occasional metadata fetch)
- ⚠️ NFTs tab is slow (blockchain-dependent)
- ⚠️ No pagination for large collections

**Main Bottleneck:** NFTs tab relies on blockchain scanning

**Best Solution:** Database-first architecture with background sync

**Quick Win:** Virtual scrolling + loading skeletons = Better perceived performance
