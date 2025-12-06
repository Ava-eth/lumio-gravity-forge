# Admin Verification Status Bug - ROOT CAUSE FOUND

## Issue Description
After admin approves and verifies a collection through the admin panel, the status in `collection_verification_requests` table does NOT update from `'pending'` to `'verified'`. Collections remain stuck at `'pending'` status in both database and UI.

## ROOT CAUSE IDENTIFIED ✅

**The RLS (Row Level Security) policy is blocking updates!**

The admin update policy uses a JWT claim that doesn't exist:
```sql
-- BROKEN POLICY (original):
CREATE POLICY "Admins can update verification requests"
ON collection_verification_requests
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM admin_wallets
    WHERE wallet_address = current_setting('request.jwt.claim.wallet_address', true)  -- ❌ This is always NULL!
    AND ((privileges ->> 'platform_admin')::boolean = true)
  )
);
```

The anon key JWT token does NOT have a `wallet_address` claim, so `current_setting('request.jwt.claim.wallet_address', true)` returns NULL, and the policy blocks ALL updates.

### Proof:
```javascript
// Direct REST API test returns 200 OK but empty array (RLS blocked)
const updateResponse = await fetch(url, { method: 'PATCH', body: {...} });
// Response: { status: 200, data: [] }  // Empty = blocked by RLS
```

## SOLUTION

Apply the migration: `supabase/migrations/20251206_fix_verification_rls.sql`

This migration:
1. Drops the broken policy
2. Creates a new policy that checks `auth.uid()` against `users` table to find wallet
3. Joins with `admin_wallets` to verify admin privileges

### New Policy:
```sql
CREATE POLICY "Admins can update verification requests"
ON collection_verification_requests
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 
    FROM users u
    INNER JOIN admin_wallets aw ON LOWER(u.wallet_address) = LOWER(aw.wallet_address)
    WHERE u.id = auth.uid()  -- ✅ Uses authenticated user ID
    AND (aw.privileges ->> 'platform_admin')::boolean = true
  )
);
```

## How to Apply the Fix

1. Go to **Supabase Dashboard** → SQL Editor
2. Copy the contents of `supabase/migrations/20251206_fix_verification_rls.sql`
3. Paste and click **Run**
4. Verify the policies are updated (query at the end shows results)

## Reproduction Steps
1. Go to `/admin` panel
2. Navigate to verification section
3. Select a pending collection (e.g., "SPACE ID - Genesis of Gravity" - `0x802c02246ed0e2264167f55ee75fe3cb3eda41cb`)
4. Click "Approve" or "Review & Verify"
5. Confirm blockchain transaction
6. **Expected:** Status changes to `'verified'`
7. **Actual:** Status remains `'pending'`

## Console Output (When Attempting Verification)
```
Approving collection: 0x802c02246ed0e2264167f55ee75fe3cb3eda41cb
Blockchain transaction successful for request: bd191a61-9a86-42af-b2bd-51f87ba61a88
```
(No error, transaction succeeds, but database not updated)

## Database Schema
Table: `collection_verification_requests`

**Columns:**
- `id` (uuid)
- `contract_address` (text)
- `contract_name` (text)
- `contract_symbol` (text)
- `owner_wallet` (text)
- `mint_price` (numeric)
- `total_supply` (numeric)
- `status` (text) - **THIS IS THE PROBLEM FIELD**
- `admin_notes` (text)
- `requested_at` (timestamp)
- `reviewed_at` (timestamp)
- `reviewed_by_wallet` (text)
- `created_at` (timestamp)
- `updated_at` (timestamp)

**Note:** `verified_on_chain_at` column does NOT exist (attempted to use it, caused silent failures)

## Current Status Constraint
```sql
CHECK (status IN ('pending', 'approved', 'verified', 'rejected'))
```

## Affected Components

### 1. CollectionVerificationManager.tsx
**Location:** `src/components/admin/CollectionVerificationManager.tsx`

**Current Flow:**
1. User clicks approve → `handleApprove()` called (line ~162)
2. Blockchain transaction sent: `setCollectionAllowed(address, true)`
3. Transaction succeeds → `useEffect` on line 265 triggers
4. Calls `handleStatusUpdate(selectedRequest.id, 'approved')` (line 267)
5. `updateStatusMutation` runs (line 64-122)
6. **Should update status to `'verified'`** but currently updates to `'approved'`

**Attempted Fix (NOT WORKING):**
Changed line 78 from `status,` to `status: 'verified',` - did not work

### 2. VerificationRequestsAdmin.tsx
**Location:** `src/components/admin/VerificationRequestsAdmin.tsx`

**Current Flow:**
1. User clicks "Review & Verify" → `handleReview()` called (line ~108)
2. Updates DB to `status = 'approved'` (line 113-122)
3. If contract owner, calls `setCollectionVerified(address, true)` (line 138)
4. After blockchain success, should update to `status = 'verified'` (line 147-154)

**Attempted Fix (NOT WORKING):**
Lines 147-154 update query with `status: 'verified'` - executes but status stays `'pending'`

## Database Current State
```javascript
// Result from: SELECT * FROM collection_verification_requests
[
  {
    name: 'Welcome to Lumio',
    address: '0xe433592c...',
    status: 'verified', // This one was backfilled via SQL migration
  },
  {
    name: 'SPACE ID - Genesis of Gravity',
    address: '0x802c0224...',
    status: 'pending', // STUCK - blockchain tx succeeded but status not updating
  },
  // ... 5 more stuck at 'pending'
]
```

## What Was Tried (All Failed)

### Attempt 1: Remove `verified_on_chain_at` Column
**Rationale:** Column doesn't exist, causing silent failures  
**Result:** ❌ Still not working

### Attempt 2: Update `CollectionVerificationManager` Mutation
**Changed:** `updateStatusMutation` to always set `status: 'verified'`  
**Result:** ❌ Still not working

### Attempt 3: Update `VerificationRequestsAdmin` Handlers
**Changed:** Both `handleReview()` and `handleVerifyOnChain()` to set `status: 'verified'`  
**Result:** ❌ Still not working

### Attempt 4: SQL Migration Backfill
**File:** `supabase/migrations/20251206_backfill_verified_status.sql`  
**Result:** ✅ Works for Lumio Factory collections where `user_contracts.is_verified = true`  
**Limitation:** Doesn't help with live admin panel verification

## Possible Root Causes (Investigate These)

### 1. Real-time Subscription Overwriting Updates
**Location:** `VerificationRequestsAdmin.tsx` lines 57-72

```typescript
const subscription = supabase
  .channel('verification_requests_admin')
  .on('postgres_changes', { event: '*', ... }, () => {
    fetchRequests(); // This might be refetching old data
  })
  .subscribe();
```

**Theory:** Real-time subscription triggers `fetchRequests()` before database update completes, overwriting the new status with old cached data.

### 2. React Query Cache Invalidation Issue
**Location:** `CollectionVerificationManager.tsx` line 104

```typescript
queryClient.invalidateQueries({ queryKey: ['verification-requests'] });
```

**Theory:** Cache might not be invalidating properly, showing stale data.

### 3. Database Row-Level Security (RLS) Policy
**Theory:** Supabase RLS policies might be blocking UPDATE operations for `status` field when value is `'verified'`.

**Check:**
```sql
-- Run in Supabase SQL Editor
SELECT * FROM pg_policies WHERE tablename = 'collection_verification_requests';
```

### 4. Database Trigger Overriding Status
**Theory:** There might be a database trigger that resets status after update.

**Check:**
```sql
-- Run in Supabase SQL Editor
SELECT * FROM pg_trigger WHERE tgrelid = 'collection_verification_requests'::regclass;
```

### 5. TypeScript Type Mismatch
**Theory:** The `'verified'` string literal might not match database enum exactly (encoding, whitespace, case).

**Check:** Verify database constraint exactly matches:
```sql
SELECT con.conname, pg_get_constraintdef(con.oid)
FROM pg_constraint con
WHERE con.conrelid = 'collection_verification_requests'::regclass
  AND con.contype = 'c';
```

## Verification Scripts

### Check Current Database Status
```bash
node check-verification-status.mjs
```

### Check Table Schema
```bash
node check-table-schema.mjs
```

### Backfill External Collections (if verified on-chain)
```bash
node backfill-external-verification.mjs
```

## Related Files
- `src/components/admin/CollectionVerificationManager.tsx` - Lumio Marketplace verification
- `src/components/admin/VerificationRequestsAdmin.tsx` - Open Marketplace verification
- `supabase/migrations/20251206_backfill_verified_status.sql` - SQL backfill (works)
- `backfill-external-verification.mjs` - Node.js backfill script
- `check-verification-status.mjs` - Database status checker
- `check-table-schema.mjs` - Schema validator

## Test Collection Details
**Name:** SPACE ID - Genesis of Gravity  
**Address:** `0x802c02246ed0e2264167f55ee75fe3cb3eda41cb`  
**Request ID:** `bd191a61-9a86-42af-b2bd-51f87ba61a88`  
**Current Status:** `'pending'` (should be `'verified'` after admin approval)  
**Type:** External collection (not in `user_contracts` table)

## Expected Behavior
1. Admin approves collection → blockchain tx sent
2. Blockchain tx succeeds → `setCollectionAllowed(address, true)` confirmed
3. Database updated → `status = 'verified'`, `updated_at = NOW()`
4. UI refreshes → Collection appears in "Verified" tab
5. Badge shows blue "Verified" checkmark

## Actual Behavior
1. Admin approves collection → blockchain tx sent ✅
2. Blockchain tx succeeds ✅
3. Database NOT updated → status stays `'pending'` ❌
4. UI shows "Pending" still ❌
5. Badge remains yellow "Pending" ❌

## Debug Commands

### Check if update query is executing
Add to `CollectionVerificationManager.tsx` line 76:
```typescript
console.log('Updating status for request:', requestId, 'to:', 'verified');
const result = await supabase
  .from('collection_verification_requests')
  .update({ status: 'verified', admin_notes: notes, reviewed_at: new Date().toISOString(), reviewed_by_wallet: reviewerWallet })
  .eq('id', requestId)
  .select(); // Add .select() to see what was updated
console.log('Update result:', result);
if (result.error) console.error('Update error:', result.error);
```

### Check RLS policies
```sql
-- In Supabase SQL Editor
SELECT * FROM collection_verification_requests WHERE id = 'bd191a61-9a86-42af-b2bd-51f87ba61a88';

-- Try manual update
UPDATE collection_verification_requests 
SET status = 'verified' 
WHERE id = 'bd191a61-9a86-42af-b2bd-51f87ba61a88';

-- Check if it worked
SELECT status FROM collection_verification_requests WHERE id = 'bd191a61-9a86-42af-b2bd-51f87ba61a88';
```

## Last Known Good State
SQL migration successfully updated 1 Lumio Factory collection from database (using `user_contracts.is_verified`). This proves:
- ✅ Status constraint accepts `'verified'` value
- ✅ Database allows UPDATE operations on status field
- ✅ UI can display `'verified'` status correctly

**Conclusion:** The issue is specifically with the admin panel's live update mechanism, not the database schema itself.

---

**Status:** 🟡 ROOT CAUSE FOUND - FIX READY  
**Priority:** HIGH  
**Blocker:** Admin panel verification workflow broken until RLS fix is applied  
**Date:** December 6, 2025  
**Root Cause:** RLS policy using non-existent JWT claim  
**Fix:** Apply `supabase/migrations/20251206_fix_verification_rls.sql` in Supabase Dashboard
