# Honor Badge & Perks System

## Overview

The Honor Badge system rewards NFT collection holders with tiered badges and associated perks. Users who own NFTs from specific collections automatically receive badges that grant them bonus LP claim multipliers.

## Badge Tiers

| Tier | Requirements | LP Multiplier | Visual |
|------|--------------|---------------|--------|
| **Bronze** 🥉 | Own NFTs from Collection A | 2x | Amber/Bronze colors |
| **Silver** 🥈 | Own NFTs from Collection B | 3x | Slate/Silver colors |
| **Gold** 🥇 | Own NFTs from Collection C | 4x | Yellow/Gold colors |
| **Platinum** 👑 | Own NFTs from ALL three collections | 5x | Purple/Platinum colors |

## Features

### 1. Automatic Badge Detection
- Badges are automatically calculated based on NFT ownership in `nft_metadata` table
- Real-time updates when NFTs are transferred
- Cached for performance with automatic refresh every 5 minutes

### 2. LP Claim Bonuses
- Badge holders receive multiplied LP rewards on daily claims
- Example: Base claim of 5 LP becomes 10 LP with Bronze badge (2x)
- Bonus displayed prominently in claim UI with sparkle animation

### 3. Visual Components
- **Perks Component**: Displays badge tier, multiplier, and active perks
- **Enhanced LP Claim Card**: Shows bonus amounts and badge tier
- Different color schemes for each tier
- Smooth animations and visual feedback

## Architecture

### Database Schema

```sql
-- Badge tier configuration
CREATE TABLE badge_tiers (
    id UUID PRIMARY KEY,
    collection_address TEXT UNIQUE NOT NULL,
    tier_name TEXT NOT NULL,
    tier_level INTEGER NOT NULL,
    perk_lp_multiplier DECIMAL(3,2) NOT NULL
);

-- User badge cache
CREATE TABLE user_badges (
    id UUID PRIMARY KEY,
    user_address TEXT UNIQUE NOT NULL,
    current_tier TEXT NOT NULL,
    tier_level INTEGER NOT NULL,
    owned_collections TEXT[],
    lp_multiplier DECIMAL(3,2) NOT NULL,
    last_checked_at TIMESTAMPTZ
);
```

### Functions

- **`calculate_user_badge_tier(wallet_address)`**: Determines badge tier from NFT ownership
- **`refresh_user_badge(wallet_address)`**: Updates cached badge data

### Frontend Components

1. **`useBadgeTier` Hook** (`src/hooks/useBadgeTier.ts`)
   - Fetches user's badge tier
   - Subscribes to NFT ownership changes
   - Auto-refreshes cache

2. **`Perks` Component** (`src/components/profile/Perks.tsx`)
   - Displays badge tier and associated perks
   - Shows requirements for next tier
   - Adaptive color scheme per tier

3. **`LPClaimCard` Component** (`src/components/leaderboard/LPClaimCard.tsx`)
   - Integrates badge multiplier into LP claims
   - Shows bonus LP amounts
   - Visual indicators for badge-enhanced claims

## Configuration

### Adding New Badge Collections

To add or update badge tier collections, update the `badge_tiers` table:

```sql
-- Update collection address for Bronze tier (Collection A)
UPDATE badge_tiers 
SET collection_address = '0xYourCollectionAddressHere'
WHERE tier_name = 'Bronze';

-- Add a new collection for Silver tier (Collection B)
UPDATE badge_tiers 
SET collection_address = '0xAnotherCollectionAddress'
WHERE tier_name = 'Silver';

-- Update multipliers if needed
UPDATE badge_tiers 
SET perk_lp_multiplier = 2.5
WHERE tier_name = 'Bronze';
```

### Default Configuration

The migration file `20251215222238_honor_badge_system.sql` includes placeholder addresses:
- Bronze: `0x0000000000000000000000000000000000000001`
- Silver: `0x0000000000000000000000000000000000000002`
- Gold: `0x0000000000000000000000000000000000000003`

**⚠️ IMPORTANT**: Replace these with actual collection addresses before production use!

## Usage

### For Users

1. **View Your Badge**: Navigate to your Profile page to see the Perks card
2. **Check Requirements**: The card shows which collections grant which badges
3. **Claim Bonus LP**: Visit the Top Traders page to claim LP with your badge multiplier

### For Developers

```typescript
// Get user's badge tier
const { tier, lpMultiplier, loading } = useBadgeTier(walletAddress);

// Use in LP claim calculation
const baseLP = 5;
const bonusLP = Math.floor(baseLP * (lpMultiplier - 1));
const totalLP = Math.floor(baseLP * lpMultiplier);
```

## API Reference

### `useBadgeTier(walletAddress: string | undefined)`

Returns:
```typescript
{
  tier: 'None' | 'Bronze' | 'Silver' | 'Gold' | 'Platinum',
  tierLevel: number,           // 0-4
  ownedCollections: string[],  // Collection addresses
  lpMultiplier: number,        // 1.0 to 5.0
  loading: boolean,
  error: Error | null
}
```

## Performance

- Badge calculation uses indexed queries on `nft_metadata`
- Results cached in `user_badges` table (5-minute TTL)
- Real-time subscription only fires on NFT ownership changes
- Client-side React Query cache reduces API calls

## Future Enhancements

- [ ] Additional perk types (e.g., reduced marketplace fees)
- [ ] Badge progression notifications
- [ ] Public badge display on profile pages
- [ ] Badge history/achievements tracking
- [ ] Dynamic tier requirements (e.g., time-based)
- [ ] Badge leaderboards

## Troubleshooting

### Badge Not Updating
1. Check that NFT ownership is recorded in `nft_metadata` table
2. Manually refresh badge: Call `refresh_user_badge('0xUserAddress')`
3. Clear React Query cache: Refresh the page

### Wrong Collection Addresses
1. Update `badge_tiers` table with correct addresses
2. Run `refresh_user_badge('0xUserAddress')` for affected users
3. Verify with: `SELECT * FROM badge_tiers;`

### LP Multiplier Not Applied
1. Ensure `walletAddress` prop is passed to `LPClaimCard`
2. Check that badge tier calculation returns correct multiplier
3. Verify `useBadgeTier` hook is not returning errors

## Migration

To apply the honor badge system:

```bash
# Apply migration
psql -h your-db-host -U your-user -d your-db -f supabase/migrations/20251215222238_honor_badge_system.sql

# Update collection addresses
psql -h your-db-host -U your-user -d your-db
> UPDATE badge_tiers SET collection_address = 'ACTUAL_ADDRESS' WHERE tier_name = 'Bronze';
```

## Files Modified/Created

### New Files
- `supabase/migrations/20251215222238_honor_badge_system.sql`
- `src/hooks/useBadgeTier.ts`
- `src/components/profile/Perks.tsx`
- `HONOR_BADGE_SYSTEM.md` (this file)

### Modified Files
- `src/components/leaderboard/LPClaimCard.tsx` - Added badge integration
- `src/pages/TopTraders.tsx` - Pass wallet address to LPClaimCard
- `src/pages/Profile.tsx` - Display Perks component

## Support

For issues or questions about the Honor Badge system:
1. Check this documentation
2. Review the migration SQL for schema details
3. Inspect `useBadgeTier` hook implementation
4. Check browser console for errors
