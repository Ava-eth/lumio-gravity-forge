# Transfer Event Listener Removal - TODO

**Date Created**: December 17, 2025  
**Status**: ⏳ PENDING - Do after external collection listing UI is complete

---

## Background

Previously implemented marketplace-side Transfer event listener to update the external indexer API in real-time when NFT transfers occurred. This was done to keep indexer ownership data up-to-date.

**Location**: `src/hooks/useMarketplaceEventListener.ts` (lines ~1140-1210)  
**Feature**: Auto-sync Transfer events to indexer API every 2 minutes  
**Endpoint Called**: `POST /v1/update/transfer` on https://lumio-nft-api.possibleorieke.workers.dev

---

## What Changed

The **external indexer team** has now implemented their own polling system that:
- Scans Gravity blockchain every 2 minutes for new Transfer events
- Updates ownership automatically
- No longer requires marketplace to send updates

This makes the marketplace-side listener **redundant and unnecessary**.

---

## What Needs to be Removed

### 1. Transfer Event Listener Code

**File**: `src/hooks/useMarketplaceEventListener.ts`

**Lines to remove**: Approximately lines 1140-1210 (search for "TRANSFER SYNC")

```typescript
// Look for this section:
if (transferSyncEnabled) {
  console.log('🔄 [TRANSFER SYNC] Scanning for Transfer events...');
  
  const transferFilter = {
    topics: [transferEventTopic],
  };
  
  const transferLogs = await publicClient.getLogs({
    fromBlock: fromBlock,
    toBlock: toBlock,
    topics: transferFilter.topics,
  });
  
  // ... rest of transfer sync logic
}
```

**Also remove**:
- `transferSyncEnabled` state variable
- `transferSyncStats` state variable
- `setTransferSyncEnabled` function from return statement
- Transfer sync UI toggle in `MarketplaceListenerDebug.tsx`

### 2. Indexer Transfer Service

**Files to delete**:
- `src/services/indexer-transfer-service.ts` - Core API integration for indexer updates
- `src/services/transfer-backfill-service.ts` - Historical backfill logic

### 3. Environment Variable

**File**: `.env`

Remove:
```env
VITE_INDEXER_API_KEY="lumio_f90b03c3746595d88822c3d12d0bf32056b6fceca3dc9f9e1a4e955397926a4d"
```

### 4. Documentation

**Files to update/remove**:
- `TRANSFER_SYNC_IMPLEMENTATION.md` - Either delete or mark as deprecated
- `src/hooks/READ_ME_TRANSFER_UPDATE.md` - Either delete or note that indexer handles this now
- `src/hooks/apiforquestion1.md` - Same as above

### 5. Debug UI Components

**File**: `src/pages/MarketplaceListenerDebug.tsx`

Remove:
- "Transfer Event Indexer Sync" card/section
- Toggle for enabling/disabling transfer sync
- Transfer sync statistics display
- Manual backfill UI

---

## When to Remove

**⚠️ IMPORTANT**: Do NOT remove until:
1. ✅ External collection listing documentation is finalized
2. ✅ External collection submission UI is complete (or at least functional)
3. ✅ Verified that indexer's polling system is working reliably (test for 1-2 weeks)
4. ✅ Confirmed no ownership sync issues reported by users

**Reasoning**: Keep as backup in case indexer's polling fails or has issues. Once new system is proven stable, we can safely remove the marketplace-side implementation.

---

## Testing Before Removal

Before removing the transfer listener:

1. **Monitor indexer updates**:
   - Pick 3-5 active collections with frequent trades
   - Watch for NFT transfers over 1 week period
   - Verify ownership updates appear within 2-4 minutes
   - Check for any missed transfers or stale data

2. **Test edge cases**:
   - Rapid transfers (multiple transfers in same block)
   - Large batch transfers (airdrops)
   - Transfers during high network load

3. **User feedback**:
   - No reports of "NFT showing wrong owner"
   - No complaints about stale listings

4. **Database check**:
   ```sql
   -- Check for stale marketplace_items (listed NFTs transferred away)
   SELECT COUNT(*) 
   FROM marketplace_items 
   WHERE is_active = true 
     AND updated_at < NOW() - INTERVAL '1 hour';
   ```

If any tests fail, **DO NOT REMOVE** the listener until indexer team fixes their polling.

---

## Removal Steps (When Ready)

1. **Create backup branch**:
   ```bash
   git checkout -b backup/transfer-event-listener
   git push origin backup/transfer-event-listener
   ```

2. **Remove code** (in order):
   - Delete service files first
   - Remove hook logic
   - Remove UI components
   - Remove environment variable
   - Update/delete documentation

3. **Test thoroughly**:
   - Run full build: `npm run build`
   - Test marketplace locally: `npm run dev`
   - Check no console errors about missing imports
   - Verify ownership still updates (via indexer)

4. **Deploy and monitor**:
   - Deploy to production
   - Monitor for 48 hours
   - Watch for ownership sync issues
   - Be ready to rollback if problems occur

5. **Final cleanup**:
   - Remove backup branch after 2 weeks of stable operation
   - Update changelog to note removal

---

## Rollback Plan

If indexer polling fails after removal:

1. **Revert deployment**:
   ```bash
   git checkout backup/transfer-event-listener
   # Or revert specific files
   git checkout <previous-commit-hash> -- src/hooks/useMarketplaceEventListener.ts
   ```

2. **Re-enable API key** in Supabase dashboard

3. **Re-deploy** marketplace

4. **Notify indexer team** of issues

---

## Estimated Effort

- **Code removal**: 30-60 minutes
- **Testing**: 2-3 hours
- **Monitoring post-deployment**: 1-2 weeks

---

## Related Files

- `src/hooks/useMarketplaceEventListener.ts` - Main hook with transfer sync
- `src/services/indexer-transfer-service.ts` - API integration
- `src/services/transfer-backfill-service.ts` - Historical backfill
- `src/pages/MarketplaceListenerDebug.tsx` - Debug UI
- `TRANSFER_SYNC_IMPLEMENTATION.md` - Implementation docs

---

**Last Updated**: December 17, 2025  
**Assignee**: TBD (after external listing UI complete)  
**Priority**: Low (not urgent, but should be done for code cleanliness)
