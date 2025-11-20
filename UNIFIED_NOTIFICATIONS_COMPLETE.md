# Unified Activity & Notification System

## Summary

Successfully merged the notifications system into the existing activities table, creating a unified system where all platform events serve as both activity records and notifications.

## Database Changes

### Migration File
`supabase/migrations/20251120_merge_activities_notifications.sql`

### Key Changes to `activities` Table

1. **New Fields Added:**
   - `title` TEXT - Auto-generated notification title
   - `message` TEXT - Auto-generated notification message  
   - `is_read` BOOLEAN DEFAULT false - Track read/unread status
   - `nft_name` TEXT - NFT name for display
   - `nft_image_url` TEXT - NFT image for notifications
   - `collection_name` TEXT - Collection name
   - `collection_address` TEXT - Collection contract address
   - `token_id` TEXT - NFT token ID

2. **Expanded Activity Types:**
   Added support for all notification types:
   - Existing: `mint`, `list`, `sale`, `transfer`, `like`, `deploy`, `follow`, `delist`, `purchase`
   - New: `buy`, `sell`, `bid`, `auction_start`, `auction_end`, `auction_won`, `auction_outbid`, `offer_received`, `offer_accepted`

3. **Auto-Generation Function:**
   Created `generate_activity_notification()` trigger function that automatically generates appropriate title and message based on activity_type with emoji icons:
   - ❤️ like - "New Like"
   - 👤 follow - "New Follower"  
   - 🎉 purchase - "Purchase Complete"
   - 💰 sale - "NFT Sold"
   - 📝 list - "Listed for Sale"
   - ❌ delist - "NFT Delisted"
   - 🔨 bid - "New Bid"
   - 🏁 auction_start - "Auction Started"
   - ⏰ auction_end - "Auction Ended"
   - 🏆 auction_won - "Auction Won!"
   - ⚠️ auction_outbid - "Outbid"
   - ✨ mint - "NFT Minted"
   - 📤 transfer - "NFT Transferred"
   - 🚀 deploy - "Collection Deployed"

4. **Performance Indexes:**
   - `idx_activities_is_read` - Query unread notifications
   - `idx_activities_user_unread` - Partial index for fast unread count

5. **Updated RLS Policies:**
   - Users can update their own activities (to mark as read)

## Code Changes

### 1. Updated `src/hooks/useActivity.ts`

**New Exports:**
- `unreadCount` - Number of unread notifications
- `markAsRead(activityIds)` - Mark single or multiple activities as read
- `markAllAsRead()` - Mark all user's activities as read
- `isMarkingAsRead` - Loading state for mark operations

**Updated Activity Interface:**
```typescript
export interface Activity {
  // ... existing fields
  title?: string;
  message?: string;
  is_read?: boolean;
  token_id?: string; // Changed from number to string
}
```

**New Features:**
- Fetches activities with NFT details
- Tracks unread count with 15s refresh
- Real-time updates invalidate both activity list and unread count
- Mark as read mutations

### 2. Updated `src/components/notifications/NotificationBell.tsx`

**Changed From:**
- Using `useNotifications` hook (separate notifications table)
- Accessing notification-specific fields

**Changed To:**
- Using `useActivity` hook (unified activities table)
- Displaying activities as notifications
- Shows NFT images when available, emoji icons otherwise
- Auto-marks as read on click
- "Mark all read" button
- Unread indicator badge (9+ for counts > 9)

### 3. Updated `src/hooks/useLike.ts`

**Changed From:**
- Recording activity for liker only
- Using `NotificationService.notifyLike()` for owner notification

**Changed To:**
- Records activity for NFT owner (creates notification)
- Fetches NFT metadata (name, image, collection, token_id)
- Gets owner's user_id and records activity with full details
- Auto-generates title/message via database trigger
- Removed NotificationService import

### 4. Updated `src/hooks/useFollow.ts`

**Changed From:**
- Recording activity for follower only
- Using `NotificationService.notifyFollow()` for creator

**Changed To:**
- Records TWO activities:
  1. For follower (their own follow record)
  2. For creator (notification of new follower)
- Both use same data, different user_id
- Auto-generates appropriate title/message via trigger
- Removed NotificationService import

## How It Works

### Flow for "Like" Event

1. User clicks like on an NFT
2. `useLike` inserts record into `nft_likes` table
3. Fetches NFT metadata (name, image, owner, etc.)
4. Gets owner's `user_id` from wallet address
5. Calls `recordActivity()` with owner's user_id and NFT details
6. Database trigger auto-generates:
   ```
   title: "❤️ New Like"
   message: "Cool NFT received a like"
   ```
7. Activity inserted with `is_read = false`
8. Real-time subscription fires in NotificationBell
9. Badge count updates, notification appears in dropdown
10. Clicking notification marks as read and navigates to NFT

### Flow for "Follow" Event

1. User follows a creator
2. `useFollow` inserts record into `user_follows` table
3. Records TWO activities:
   - One for follower (their activity history)
   - One for creator (notification)
4. Creator's activity auto-generates:
   ```
   title: "👤 New Follower"
   message: "You have a new follower"
   ```
5. Both activities inserted, only creator's shows in notifications
6. Real-time update triggers UI refresh

## Migration Instructions

### Apply in Supabase Dashboard

1. Go to Supabase project → SQL Editor
2. Copy content from `supabase/migrations/20251120_merge_activities_notifications.sql`
3. Paste and execute
4. Verify:
   - `activities` table has new columns
   - `generate_activity_notification()` function exists
   - Trigger `trg_generate_activity_notification` is active

### Test Notification System

1. Like an NFT you don't own
2. Check bell icon - should show badge with "1"
3. Click bell - notification should appear with NFT image
4. Click notification - should navigate to NFT and mark as read
5. Badge should update to "0"

## Benefits of Unified System

1. **Single Source of Truth:** Activities and notifications are the same data
2. **Automatic Title/Message:** Database trigger generates appropriate text
3. **Performance:** One table instead of two, fewer queries
4. **Consistency:** All events follow same pattern
5. **Extensibility:** Easy to add new activity types
6. **Real-time:** Single subscription handles both activities and notifications
7. **Simplified Code:** Removed entire NotificationService layer

## Future Enhancements

To add notifications for marketplace actions:

```typescript
// In useMarketplace.ts or similar hooks
recordActivity({
  user_id: seller_user_id,
  activity_type: 'sale',
  nft_id: nft.id,
  collection_id: nft.collection_id,
  price: salePrice,
  currency: 'G',
  from_address: sellerWallet,
  to_address: buyerWallet,
  transaction_hash: txHash,
  nft_name: nft.name,
  nft_image_url: nft.image,
  collection_address: nft.collection_address,
  token_id: nft.token_id,
});
```

The database trigger will automatically generate:
- Title: "💰 NFT Sold"
- Message: "Cool NFT has been sold"

## Files Changed

1. ✅ `supabase/migrations/20251120_merge_activities_notifications.sql` (NEW)
2. ✅ `src/hooks/useActivity.ts` (UPDATED)
3. ✅ `src/components/notifications/NotificationBell.tsx` (UPDATED)
4. ✅ `src/hooks/useLike.ts` (UPDATED)
5. ✅ `src/hooks/useFollow.ts` (UPDATED)

## Files No Longer Needed

- `supabase/migrations/20251120_create_notifications_table.sql` - Superseded by unified migration
- `src/hooks/useNotifications.ts` - Replaced by enhanced useActivity
- `src/services/notificationService.ts` - Logic moved to database trigger

## Status

✅ Code committed and pushed to GitHub  
⏳ Migration needs to be applied in Supabase dashboard  
⏳ Test like/follow notifications after migration  
⏳ Optional: Add marketplace action notifications
