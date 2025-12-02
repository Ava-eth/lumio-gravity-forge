# Notification Duplicate Sources Analysis

## Found Sources of Activity/Notification Inserts:

### 1. Database Triggers (Supabase migrations)
- `log_marketplace_listing()` - Triggers on nft_metadata UPDATE when is_listed changes
- `log_marketplace_delist()` - Triggers on nft_metadata UPDATE when is_listed changes
- `log_marketplace_sale()` - Triggers on nft_metadata UPDATE when owner_address changes

### 2. Client-side Event Listener (useMarketplaceEventListener.ts)
- Listens to blockchain events: Listed, Bought, Canceled
- Inserts activities for OpenMarket AND LumioMarketplace
- Lines 263, 398, 417, 522, 571, 676, 750, 768, 855

### 3. Client-side Hooks
- `useActivity.ts` - Manual activity recording (lines 254, 264, 273)
- `useOpenMarketplace.ts` - Records marketplace activities (line 368)

### 4. Debug Pages
- `MarketplaceListenerDebug.tsx` - Test page that manually inserts activities

## Issues Identified:

### Problem 1: Duplicate Inserts on Page Reload
- `useMarketplaceEventListener` initializes on mount and scans last 1000 blocks
- Each page reload re-processes the same blockchain events
- The `activityExists()` check only checks transaction_hash, but might fail if:
  - Transaction hash is null
  - Different activity types for same transaction
  - Race conditions between multiple browser tabs

### Problem 2: Multiple Sources for Same Event
For a single marketplace sale, activities can be inserted by:
1. **Database trigger** (when nft_metadata.owner_address changes)
2. **Event listener** (when processing Bought event from blockchain)
3. **Manual recording** (when user executes buy transaction)

This means 3-4 notifications per transaction!

### Problem 3: Database Trigger Fires on Every UPDATE
The triggers fire on ANY update to nft_metadata, including:
- Background sync processes
- Page reloads that refresh data
- Multiple users viewing the same NFT

## Recommended Fixes:

1. **Add Better Deduplication in activityExists()**
   - Check by (transaction_hash + activity_type + collection_address + token_id)
   - Not just transaction_hash alone

2. **Disable Redundant Sources**
   - Choose ONE source per activity type (prefer database triggers for reliability)
   - Disable client-side activity inserts if triggers handle it

3. **Add State Persistence for Event Listener**
   - Store processed transaction hashes in localStorage/IndexedDB
   - Don't re-process events that are already in database

4. **Add Timestamp Check**
   - Only process events from last 24 hours on page reload
   - Full historical scan should be manual/admin-only
