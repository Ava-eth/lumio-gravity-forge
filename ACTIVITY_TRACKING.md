# Real-Time Activity Tracking System

## Overview
The Lumio platform now has a comprehensive real-time activity tracking system that automatically records and displays all user actions across the platform.

## Features

### ✅ Real-Time Updates
- **Live monitoring** via Supabase real-time subscriptions
- Instant activity feed updates without manual refresh
- No more "Sync" buttons - everything is automatic

### ✅ Tracked Activities

1. **NFT Minting** - Record when users mint NFTs
2. **Listing** - Record when NFTs are listed on marketplace
3. **Delisting** - Record when NFTs are removed from marketplace
4. **Purchases** - Record when users buy NFTs
5. **Sales** - Record when users sell NFTs
6. **Transfers** - Record NFT transfers between wallets
7. **Likes** - Record when users like NFTs
8. **Follows** - Record when users follow creators
9. **Deployments** - Record contract deployments

### ✅ Activity Data Captured

Each activity includes:
- Activity type
- NFT name and image
- Collection address
- Token ID
- Transaction hash (when available)
- Price (for sales/purchases)
- Buyer/seller addresses
- Timestamp

## Implementation

### Core Hooks

#### `useActivity`
Main hook for fetching and subscribing to activities:
```typescript
const { activities, isLoading, recordActivity } = useActivity();
```

Features:
- Real-time subscription to user activities
- Automatic cache invalidation
- Global activity feed support

#### `useActivityRecorder`
Utility hook for recording activities:
```typescript
const activityRecorder = useActivityRecorder();

// Record a mint
activityRecorder.recordMint({
  nft_name: "Cool NFT",
  collection_address: "0x...",
  token_id: 1,
  transaction_hash: "0x..."
});
```

### Auto-Recording Integrations

Activities are automatically recorded in these hooks:

1. **`useLike`** - Records likes when users like NFTs
2. **`useFollow`** - Records follows when users follow creators
3. **Profile page** - Records delist actions

### Database Structure

Activities are stored in the `activities` table with:
- Real-time triggers enabled
- RLS policies for secure access
- Indexed for fast queries

### Real-Time Architecture

```
User Action → Record to DB → Supabase Realtime → React Query Cache → UI Update
     ↓                                                                    ↑
Transaction Hash                                              Live Badge Indicator
```

## Usage Examples

### Recording a Purchase
```typescript
const activityRecorder = useActivityRecorder();

activityRecorder.recordPurchase({
  nft_name: "My NFT",
  nft_image_url: "https://...",
  collection_address: "0x...",
  token_id: 123,
  price: 100,
  seller_address: "0x...",
  transaction_hash: "0x..."
});
```

### Displaying Activities
```typescript
const { activities, isLoading } = useActivity();

return (
  <div>
    {activities.map(activity => (
      <ActivityCard key={activity.id} activity={activity} />
    ))}
  </div>
);
```

## UI Indicators

### Live Status Badge
The Activity tab shows a live indicator:
- Green pulsing dot
- "Live" text badge
- Real-time updates

### Activity Feed
- Displays NFT images
- Shows activity type badges
- Links to transaction explorer
- Timestamps for each action

## Performance

- **Instant updates**: Activities appear immediately via real-time subscription
- **Optimized queries**: 30-second stale time prevents unnecessary refetches
- **Silent recording**: Activity recording failures don't disrupt user flow

## Future Enhancements

Potential improvements:
- Activity filters (type, date range)
- Activity notifications
- Activity analytics dashboard
- Export activity history
- Bulk activity recording for syncing historical data

## Migration Notes

### Removed Features
- ❌ Manual "Sync Activities" button in Profile page
- ❌ Edge function dependency for activity fetching

### Added Features
- ✅ Real-time activity subscriptions
- ✅ Automatic activity recording across the platform
- ✅ Live status indicators
- ✅ Enhanced activity metadata (images, names, etc.)

## Developer Guide

### Adding New Activity Types

1. Update the `Activity` interface in `useActivity.ts`:
```typescript
activity_type: 'mint' | 'list' | 'YOUR_NEW_TYPE';
```

2. Add a recording function in `useActivityRecorder.ts`:
```typescript
const recordYourAction = (params) => {
  recordActivity({
    activity_type: 'YOUR_NEW_TYPE',
    // ... other params
  });
};
```

3. Call the recorder in the relevant component/hook:
```typescript
const activityRecorder = useActivityRecorder();
activityRecorder.recordYourAction({ ... });
```

## Troubleshooting

### Activities Not Appearing
- Check browser console for errors
- Verify user is authenticated
- Ensure real-time is enabled in Supabase
- Check RLS policies on `activities` table

### Slow Updates
- Verify network connection
- Check Supabase real-time quota
- Review React Query cache settings

### Missing Activity Data
- Ensure all required fields are passed to `recordActivity`
- Check that user_id is correctly resolved
- Verify wallet address is set
