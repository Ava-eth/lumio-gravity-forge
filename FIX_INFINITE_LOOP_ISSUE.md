# Fix: Infinite Loop in sync_marketplace_items Trigger

## Problem

The profile page is loading forever after applying a migration that updates `nft_metadata`.

### Root Cause

**Circular Trigger Dependency:**

1. Migration runs: `UPDATE nft_metadata SET is_listed = true ...`
2. This fires trigger: `trigger_sync_marketplace_items`
3. Trigger function calls: `sync_marketplace_items()`
4. Function updates: `UPDATE nft_metadata SET owner_address = ...` (at the end)
5. This fires the trigger again → **INFINITE LOOP** 🔄

### The Problematic Code

```sql
CREATE OR REPLACE FUNCTION public.sync_marketplace_items()
RETURNS trigger
AS $function$
BEGIN
  -- ... logic ...
  
  -- ⚠️ THIS CAUSES INFINITE RECURSION:
  UPDATE nft_metadata
  SET owner_address = '0x1b7aa2f821f4f1b46e193c39c2c5d071e25eb5cc',
      seller_address = '0xb38d03ec41c4381aa8df782903901ef1146dada7',
      marketplace_contract = '0x1b7aa2f821f4f1b46e193c39c2c5d071e25eb5cc',
      is_listed = true,  -- ⚠️ Triggers the same trigger again!
      price = 1,
      updated_at = now()
  WHERE collection_address = '0xcb9e5df85efeedb04c087686492a9fa54db6c071'
    AND token_id IN (0, 1);
  
  RETURN NEW;
END;
$function$;
```

## Solution

### Step 1: Run Emergency Fix (IMMEDIATE)

Run this SQL in Supabase to stop the infinite loop:

```sql
-- Drop the problematic trigger immediately
DROP TRIGGER IF EXISTS trigger_sync_marketplace_items ON nft_metadata;
```

This will stop the hanging queries immediately.

### Step 2: Apply Complete Fix

Run the complete fix from `EMERGENCY_FIX_INFINITE_LOOP_TRIGGER.sql`:

```bash
# In Supabase SQL Editor, run:
cat EMERGENCY_FIX_INFINITE_LOOP_TRIGGER.sql
```

This will:
1. Drop the trigger
2. Fix the function (remove the circular UPDATE)
3. Recreate the trigger safely

### Step 3: Verify Fix

```sql
-- Check trigger is attached correctly
SELECT 
  tgname as trigger_name,
  tgrelid::regclass as table_name,
  tgenabled
FROM pg_trigger
WHERE tgname = 'trigger_sync_marketplace_items';

-- Test: This should complete instantly now
UPDATE nft_metadata 
SET is_listed = true, price = 1
WHERE collection_address = '0xcb9e5df85efeedb04c087686492a9fa54db6c071'
  AND token_id = 0;

-- Check it worked
SELECT * FROM marketplace_items
WHERE contract_address = '0xcb9e5df85efeedb04c087686492a9fa54db6c071'
  AND token_id = 0;
```

## What Changed

### Before (Broken):
```
UPDATE nft_metadata (is_listed = true)
  ↓
Trigger fires
  ↓
sync_marketplace_items() function
  ↓
Updates marketplace_items ✅
  ↓
Updates nft_metadata again ❌ (INFINITE LOOP)
  ↓
Trigger fires again
  ↓
... forever ...
```

### After (Fixed):
```
UPDATE nft_metadata (is_listed = true)
  ↓
Trigger fires
  ↓
sync_marketplace_items() function
  ↓
Updates marketplace_items ✅
  ↓
RETURN (no more updates) ✅
```

## Prevention

### Rule: Triggers Should Never Update Their Own Table

**Bad:**
```sql
CREATE TRIGGER my_trigger ON table_a
  AFTER UPDATE
  EXECUTE FUNCTION my_function();

CREATE FUNCTION my_function()
BEGIN
  UPDATE table_a SET ...;  -- ❌ Triggers itself!
END;
```

**Good:**
```sql
CREATE TRIGGER my_trigger ON table_a
  AFTER UPDATE
  EXECUTE FUNCTION my_function();

CREATE FUNCTION my_function()
BEGIN
  UPDATE table_b SET ...;  -- ✅ Updates different table
END;
```

### Alternative: Use BEFORE Trigger

If you need to modify the same row, use a `BEFORE` trigger and modify `NEW`:

```sql
CREATE TRIGGER my_trigger ON table_a
  BEFORE UPDATE  -- ✅ BEFORE, not AFTER
  EXECUTE FUNCTION my_function();

CREATE FUNCTION my_function()
BEGIN
  NEW.some_field := 'new value';  -- ✅ Modifies NEW, doesn't trigger again
  RETURN NEW;
END;
```

## Testing

After applying the fix:

1. **Profile page should load normally** (~2-3 seconds)
2. **Listing NFTs should work** without hanging
3. **Delisting NFTs should work** without hanging

## Rollback (if needed)

If something goes wrong, you can disable the trigger:

```sql
-- Disable trigger temporarily
ALTER TABLE nft_metadata DISABLE TRIGGER trigger_sync_marketplace_items;

-- Re-enable when ready
ALTER TABLE nft_metadata ENABLE TRIGGER trigger_sync_marketplace_items;
```

## Summary

- ✅ **Immediate fix**: Drop the trigger
- ✅ **Complete fix**: Remove circular UPDATE from function
- ✅ **Prevention**: Never update the same table in AFTER triggers
- ✅ **Result**: Profile page loads normally, no more infinite loops

---

**Status**: Ready to apply  
**Priority**: CRITICAL (database is hanging)  
**Impact**: Fixes profile page loading forever
