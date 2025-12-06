# Collection Verification Badge Fix

## Problem
Collections created by verified creators were not showing the verified badge because `user_contracts.is_verified` was not automatically synced with `users.is_verified_creator`.

## Root Cause
- `user_contracts` table has `is_verified` field for showing verified badge
- `users` table has `is_verified_creator` field for verified creators
- No automatic sync between these two fields
- When a creator becomes verified, their existing collections don't automatically get verified status

## Solution Implemented

### Database Migration: `20251206_sync_collection_verification.sql`

This migration implements automatic synchronization:

1. **Initial Sync**
   - Updates all existing contracts to match their creator's verification status
   - `UPDATE user_contracts SET is_verified = users.is_verified_creator`

2. **Auto-Sync on User Verification Change**
   - Function: `sync_contract_verification()`
   - Trigger: Fires when `users.is_verified_creator` is updated
   - Effect: Automatically updates all contracts owned by that user

3. **Auto-Set on New Contract Creation**
   - Function: `set_contract_verification_on_insert()`
   - Trigger: Fires when new contract is inserted
   - Effect: New contracts automatically inherit creator's verification status

## How It Works

### When a Creator Becomes Verified
```sql
-- User gets verified
UPDATE users SET is_verified_creator = true WHERE wallet_address = '0x...';

-- Trigger automatically fires and updates all their contracts
-- user_contracts.is_verified = true for all contracts by that creator
```

### When a New Collection is Created
```sql
-- New contract inserted
INSERT INTO user_contracts (user_id, contract_address, ...) VALUES (...);

-- Trigger automatically sets is_verified based on creator status
-- Before insert completes: is_verified = (SELECT is_verified_creator FROM users WHERE id = user_id)
```

## Frontend Display

Collections already check `is_verified` field to show badge:

```tsx
// FeaturedCarousel.tsx, ContractManagementCard.tsx, etc.
{collection.is_verified && (
  <img src="verified-badge.png" alt="Verified" />
)}
```

## How to Apply

### Option 1: Supabase Dashboard
1. Go to Supabase Dashboard → SQL Editor
2. Open file: `supabase/migrations/20251206_sync_collection_verification.sql`
3. Copy the SQL content
4. Paste into SQL Editor
5. Click "Run"

### Option 2: Supabase CLI
```bash
supabase db push
```

### Option 3: Manual SQL (if using psql)
```bash
psql "postgresql://..." < supabase/migrations/20251206_sync_collection_verification.sql
```

## Verification

After applying the migration, verify it worked:

```sql
-- Check contracts from verified creators
SELECT 
  uc.contract_name,
  uc.is_verified as contract_verified,
  u.display_name,
  u.is_verified_creator as creator_verified
FROM user_contracts uc
JOIN users u ON uc.user_id = u.id
WHERE u.is_verified_creator = true;

-- All rows should have contract_verified = creator_verified
```

## Test Case

**Before Migration:**
- Creator "Lumio" (`0xb38d...`) is verified creator
- Collection "Lumion third collection" has `is_verified = false`
- Badge does NOT show on collection page ❌

**After Migration:**
- Collection "Lumion third collection" has `is_verified = true`
- Badge SHOWS on collection page ✅
- Future collections automatically get verified status ✅
- If creator loses verification, collections automatically lose it too ✅

## Custom Badges (Future Enhancement)

If you want verified creators to have custom badges per collection:

1. Add column: `user_contracts.verified_badge_url TEXT`
2. Update trigger to copy from `users.verified_creator_badge_url` (if that field exists)
3. Update frontend to use custom badge URL if available:

```tsx
{collection.is_verified && (
  <img 
    src={collection.verified_badge_url || "default-verified-badge.png"} 
    alt="Verified" 
  />
)}
```

## Files Modified

- **Database**: `supabase/migrations/20251206_sync_collection_verification.sql` (NEW)
- **Frontend**: No changes needed (already checks `is_verified` field)

## Related Code

- Collection display: `src/components/sections/FeaturedCarousel.tsx`
- Contract management: `src/components/contract/ContractManagementCard.tsx`
- User contracts hook: `src/hooks/useUserContracts.ts`
