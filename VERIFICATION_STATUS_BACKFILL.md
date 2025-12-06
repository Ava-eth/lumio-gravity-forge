# Verification Status Backfill

## Problem
Collections that were already verified (have `user_contracts.is_verified = true`) still show as `'pending'` or `'approved'` in the `collection_verification_requests` table.

## Solution
This migration cross-references the `user_contracts` table (source of truth) with `collection_verification_requests` and updates the status to `'verified'` where appropriate.

## Migration File
`supabase/migrations/20251206_backfill_verified_status.sql`

## What It Does

1. **Updates Status Constraint** - Adds `'verified'` as valid status
2. **Cross-References Tables** - Joins with `user_contracts` table
3. **Updates Status** - Changes status to `'verified'` where `user_contracts.is_verified = true`
4. **Shows Results** - Displays update count and status distribution

## Logic
```sql
UPDATE collection_verification_requests cvr
SET status = 'verified'
FROM user_contracts uc
WHERE cvr.contract_address = uc.contract_address
  AND uc.is_verified = true
  AND cvr.status IN ('pending', 'approved');
```

## How to Apply

### Supabase Dashboard (Recommended)
1. Go to **Supabase Dashboard** → SQL Editor
2. Copy contents of `supabase/migrations/20251206_backfill_verified_status.sql`
3. Paste and click **Run**

## Expected Output
```
NOTICE: Backfilled X collection(s) to verified status based on user_contracts.is_verified

┌───────────┬───────┐
│  status   │ count │
├───────────┼───────┤
│ pending   │   5   │
│ verified  │   3   │
│ rejected  │   1   │
└───────────┴───────┘
```

## Verification
After migration:
1. Navigate to `/admin` → "Lumio Verification"
2. Check **"Verified"** tab - should show collections where `user_contracts.is_verified = true`

## Important Notes
- ✅ **Safe** - Only updates status field
- ✅ **Idempotent** - Can run multiple times
- ✅ **Source of Truth** - Uses `user_contracts.is_verified` as authority

## Related Files
- **Admin Panel Fix**: `src/components/admin/VerificationRequestsAdmin.tsx` (commit `fb96e4f`)
- **Verification Sync**: `supabase/migrations/20251206_sync_collection_verification.sql`
- **Documentation**: `ADMIN_VERIFICATION_STATUS_FIX.md`
