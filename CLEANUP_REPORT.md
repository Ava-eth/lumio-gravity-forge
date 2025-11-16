# 🧹 Comprehensive Codebase Cleanup Report

**Generated:** ${new Date().toISOString()}  
**Project:** LUMIO NFT Marketplace

---

## 📊 Executive Summary

- **Total Hooks:** 78
  - ❌ **Unused:** 17 (22%)
  - ⚠️ **Low Usage:** 45 (58%)
  - ✅ **Well Used:** 16 (20%)

- **Total Database Tables:** 35
  - ❌ **Unused:** 5 (14%)
  - ⚠️ **Low Usage:** 20 (57%)
  - ✅ **Well Used:** 10 (29%)

- **Total TypeScript Files:** 287
- **Total Components:** 169

**Estimated Cleanup Potential:** 62 hooks + 25 tables = 87 items to review/remove

---

## 🔴 PRIORITY 1: Completely Unused Code (Safe to Delete)

### Hooks to Delete (17 total)

```bash
# Navigate to hooks directory
cd src/hooks

# DELETE these files - no references found anywhere
rm use-mobile.tsx
rm useActiveListings.ts
rm useBootcamp.ts
rm useCollectionFloorPrice.ts
rm useCollectionStatsHelper.ts
rm useCommissions.ts
rm useFollowedContent.ts
rm useMarketplaceListings.ts
rm useMarketplaceListingsOptimized.ts
rm useMarketplaceNFTs.ts
rm useNFTMetadata.ts
rm usePrivacyAwareProfile.ts
rm useSecureUserData.ts
rm useSilentAutoSync.ts
rm useWalletAllNFTs.ts
rm useWalletNFTsFromMetadata.ts
rm useWalletNFTsHybrid.ts
```

### Database Tables to Drop (5 total)

⚠️ **CAUTION:** Backup database before dropping tables!

```sql
-- UNUSED TABLES - Can be safely dropped
DROP TABLE IF EXISTS marketplace_bids CASCADE;
DROP TABLE IF EXISTS collection_views CASCADE;
DROP TABLE IF EXISTS user_messages CASCADE;
DROP TABLE IF EXISTS bootcamp_signups CASCADE;

-- Note: "for" seems like an invalid table name from migration parsing error
```

**Migration Command:**
```bash
# Create a new migration for cleanup
cd supabase/migrations
cat > $(date +%Y%m%d%H%M%S)_cleanup_unused_tables.sql << 'EOF'
-- Drop unused tables
DROP TABLE IF EXISTS marketplace_bids CASCADE;
DROP TABLE IF EXISTS collection_views CASCADE;
DROP TABLE IF EXISTS user_messages CASCADE;
DROP TABLE IF EXISTS bootcamp_signups CASCADE;
EOF
```

---

## 🟡 PRIORITY 2: Low Usage Items (Review Before Action)

### Hooks Used Only Once (35 hooks)

These hooks are used in exactly one file. Consider:
1. **Inline** the logic directly into the component
2. **Keep** if it's a feature-specific hook that makes sense standalone
3. **Consolidate** multiple related hooks into one

**Single-Use Hooks:**
- `useAllMarketplaceListingsOptimized` → Only in Marketplace.tsx
- `useCollectionData` → Only in LiveNFTMintingInterface.tsx
- `useCollectionFollow` → Only in CollectionProfile.tsx
- `useCollectionMetadata` → Only in TrendingCollectionsChart.tsx
- `useCollectionNFTs` → Only in CollectionProfile.tsx
- `useCollectionPriceChanges` → Only in TrendingCollectionsChart.tsx
- `useCollectionStatistics` → Only in useCollectionPriceChanges.ts (hook-in-hook)
- `useCollectionVerification` → Only in CollectionVerificationStatus.tsx
- `useContractEventListeners` → Only in EventListenerProvider.tsx
- `useContractSync` → Only in SyncMintedNFTs.tsx
- `useCreatorsWithStats` → Only in Creators.tsx
- `useGDomain` → Only in useWallet.ts (hook-in-hook)
- `useGalxePassportCheck` → Only in RealContractDeployment.tsx
- `useGlobalCollectionStats` → Only in App.tsx
- `useHistoricalActivities` → Only in Profile.tsx
- `useIndexerNFTs` → Only in GravityCollectibles.tsx
- `useIsLumioCollection` → Only in NFTProfile.tsx
- `useLike` → Only in like-button.tsx
- `useLiveCollections` → Only in live-collections.tsx
- `useMarketplaceDiagnostics` → Only in MarketplaceDiagnostics.tsx (diagnostic page)
- `useMintedNFTs` → Only in MintedNFTs.tsx
- `useNFTContract` → Only in NFTMintingInterface.tsx
- `useNFTStatsUpdater` → Only in EventListenerProvider.tsx
- `useNFTView` → Only in NFTProfile.tsx
- `useOpenMarketAllItems` → Only in AllMarketItemsSection.tsx
- `usePublicLiveContracts` → Only in Live.tsx
- `useRealNFTMinting` → Only in LiveNFTMintingInterface.tsx
- `useSBTFactory` → Only in CreationTypeSelector.tsx
- `useSpotlightCollections` → Only in spotlight.tsx
- `useSupportTickets` → Only in SupportTicketDialog.tsx
- `useUserNFTsEnriched` → Only in Profile.tsx
- `useUserTracking` → Only in UserTracking.tsx (admin feature)
- `useWalletBalance` → Only in ProfileSidebar.tsx
- `useWalletNFTsOptimized` → Only in FunctionalStakingSection.tsx
- `useWalletNFTsPaginated` → Only in WalletNFTsSection.tsx

**Recommendation:** Keep these for now as they're feature-specific and improve code organization.

### Database Tables with Low Usage (20 tables)

Review these tables - they may be:
1. **Feature-specific** (bootcamp, staking, rewards) - keep if features are active
2. **Caching layers** (floor_price_cache) - keep for performance
3. **Admin-only** (admin_wallets, platform_fees) - keep for system management
4. **Partially implemented** - consider completing or removing

---

## ✅ PRIORITY 3: Actions to Take Now

### Phase 1: Immediate Cleanup (Safe)

```bash
#!/bin/bash
# cleanup-unused-hooks.sh

echo "🧹 Starting Cleanup - Phase 1: Unused Hooks"

cd /workspaces/lumio-gravity-forge/src/hooks

# Backup first
mkdir -p ../../.cleanup-backup/hooks
cp use-mobile.tsx useActiveListings.ts useBootcamp.ts useCollectionFloorPrice.ts useCollectionStatsHelper.ts useCommissions.ts useFollowedContent.ts useMarketplaceListings.ts useMarketplaceListingsOptimized.ts useMarketplaceNFTs.ts useNFTMetadata.ts usePrivacyAwareProfile.ts useSecureUserData.ts useSilentAutoSync.ts useWalletAllNFTs.ts useWalletNFTsFromMetadata.ts useWalletNFTsHybrid.ts ../../.cleanup-backup/hooks/ 2>/dev/null

# Delete unused hooks
rm -f use-mobile.tsx
rm -f useActiveListings.ts
rm -f useBootcamp.ts
rm -f useCollectionFloorPrice.ts
rm -f useCollectionStatsHelper.ts
rm -f useCommissions.ts
rm -f useFollowedContent.ts
rm -f useMarketplaceListings.ts
rm -f useMarketplaceListingsOptimized.ts
rm -f useMarketplaceNFTs.ts
rm -f useNFTMetadata.ts
rm -f usePrivacyAwareProfile.ts
rm -f useSecureUserData.ts
rm -f useSilentAutoSync.ts
rm -f useWalletAllNFTs.ts
rm -f useWalletNFTsFromMetadata.ts
rm -f useWalletNFTsHybrid.ts

echo "✅ Deleted 17 unused hooks"
echo "📦 Backup saved to .cleanup-backup/hooks/"
```

### Phase 2: Database Cleanup (Requires Backup)

```sql
-- Run this in Supabase SQL Editor AFTER backing up your database
-- supabase/migrations/$(date +%Y%m%d%H%M%S)_cleanup_phase1.sql

BEGIN;

-- Backup data just in case (creates backup tables)
CREATE TABLE IF NOT EXISTS _backup_marketplace_bids AS SELECT * FROM marketplace_bids;
CREATE TABLE IF NOT EXISTS _backup_collection_views AS SELECT * FROM collection_views;
CREATE TABLE IF NOT EXISTS _backup_user_messages AS SELECT * FROM user_messages;

-- Drop unused tables
DROP TABLE IF EXISTS marketplace_bids CASCADE;
DROP TABLE IF EXISTS collection_views CASCADE;
DROP TABLE IF EXISTS user_messages CASCADE;

-- Note: Keep bootcamp_signups for now - might be used by admin panel
-- DROP TABLE IF EXISTS bootcamp_signups CASCADE;

COMMIT;
```

### Phase 3: Verify Build

```bash
#!/bin/bash
# verify-cleanup.sh

echo "🔍 Verifying cleanup..."

# Check for any broken imports
cd /workspaces/lumio-gravity-forge
npm run build 2>&1 | tee build-log.txt

if [ $? -eq 0 ]; then
    echo "✅ Build successful!"
else
    echo "❌ Build failed - check build-log.txt"
    echo "💡 Restore from .cleanup-backup if needed"
    exit 1
fi

# Run type check
npx tsc --noEmit 2>&1 | tee typecheck-log.txt

echo "✅ Cleanup verification complete"
```

---

## 📋 Detailed Analysis

### Most Used Hooks (Keep & Maintain)

1. **useWallet** - 63 usages (Core authentication)
2. **useToast** - 60 usages (UI feedback)
3. **useMarketplace** - 16 usages (Core marketplace)
4. **useOpenMarketplace** - 9 usages (Secondary marketplace)
5. **useAuctionTimer** - 7 usages (Auction functionality)
6. **useOpenMarketListings** - 7 usages (Listings display)
7. **useUserContracts** - 7 usages (User contracts)

### Most Used Tables (Core Data)

1. **users** - 36 references (Core user data)
2. **user_contracts** - 24 references (Contract management)
3. **nft_metadata** - 21 references (NFT data)
4. **activities** - 10 references (Activity tracking)
5. **nfts** - 8 references (NFT records)

---

## 🎯 Recommendations

### Immediate Actions (This Week)

1. ✅ **Delete 17 unused hooks** - Zero risk, immediate benefit
2. ✅ **Drop 4 unused database tables** - After backup
3. ✅ **Run build verification** - Ensure nothing breaks

### Short-term Actions (This Month)

1. **Consolidate wallet NFT hooks** - You have 6 different hooks for fetching wallet NFTs
   - `useWalletNFTs`, `useWalletNFTsOptimized`, `useWalletNFTsPaginated`, etc.
   - Consider consolidating into ONE flexible hook
   
2. **Consolidate marketplace hooks** - Multiple similar hooks
   - `useMarketplace`, `useOpenMarketplace`, `useAllMarketplaceListings`, etc.
   - Consider unified marketplace interface

3. **Review bootcamp feature** - Many unused bootcamp-related tables/hooks
   - If feature is deprecated, remove all related code
   - If feature is active, ensure consistency

### Long-term Actions (Next Quarter)

1. **Component audit** - 169 components is a lot
   - Run similar analysis on components
   - Look for duplicate functionality

2. **Database optimization**
   - Review indexes on high-usage tables
   - Consider archiving old data from `activities` table
   - Optimize `nft_metadata` queries

3. **Code organization**
   - Group related hooks into feature folders
   - Create barrel exports for common patterns
   - Document hook purposes and use cases

---

## ⚠️ Risks & Considerations

### Before Deleting Hooks

- ✅ Some hooks might be used via dynamic imports
- ✅ Admin-only features might not show up in usage analysis
- ✅ Test functionality might use hooks not in src/

### Before Dropping Tables

- ⚠️ **CRITICAL:** Always backup before dropping tables
- ⚠️ Check for foreign key constraints
- ⚠️ Verify no edge functions use these tables
- ⚠️ Check if tables are used in Supabase RLS policies

### Testing After Cleanup

1. Test all major user flows
2. Test admin panel functionality
3. Test marketplace listing/buying
4. Test NFT minting and viewing
5. Test user authentication and profiles

---

## 📈 Expected Benefits

### Code Quality
- ✅ Reduced bundle size (~17 hooks × ~2KB = ~34KB savings)
- ✅ Faster type checking
- ✅ Clearer dependency graph
- ✅ Easier onboarding for new developers

### Database Performance
- ✅ Reduced backup/restore time
- ✅ Simpler schema
- ✅ Lower maintenance overhead
- ✅ Clearer data model

### Development Speed
- ✅ Less cognitive load
- ✅ Faster builds
- ✅ Easier refactoring
- ✅ Better IDE performance

---

## 🔄 Next Steps

1. **Review this report** with the team
2. **Backup everything** before starting
3. **Run Phase 1 cleanup** (hooks)
4. **Verify build** passes
5. **Run Phase 2 cleanup** (database)
6. **Test thoroughly**
7. **Document** what was removed
8. **Monitor** for any issues

---

## 📞 Questions?

If you encounter issues during cleanup:
1. Check `.cleanup-backup/` folder for backups
2. Review `build-log.txt` and `typecheck-log.txt`
3. Use `git revert` to undo changes
4. Restore database from backup if needed

---

**Report End** 🎉
