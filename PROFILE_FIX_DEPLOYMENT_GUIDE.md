# Profile Save & Discord Connection Fix - Deployment Guide

## Issue Summary

**Problem:**
1. Profile updates show "Profile updated successfully" but data doesn't persist
2. Discord connection fails with "NO MATCHING USER PROFILE FOUND FOR THIS WALLET"

**Root Cause:**
- Database security functions used **case-sensitive** wallet address comparison
- Mixed-case wallet addresses (0xAbC vs 0xabc) prevented functions from recognizing the user's own profile
- When comparison failed, functions returned only public data (without `wallet_address` field)
- This caused profile updates to fail silently

**Solution:**
- Updated all database functions to use **case-insensitive** comparison: `LOWER(wallet_address) = LOWER(viewer_wallet)`
- Added `discord_username` to public profile data for visibility
- Added fallback logic to use `user.id` when `wallet_address` is missing
- Added force refetch after updates to ensure UI syncs immediately

---

## ✅ What's Already Fixed in Code

The following files have been updated and are ready:

### Frontend Code (Already Deployed)
- ✅ `src/pages/Profile.tsx` - Added fallback logic and force refetch
- ✅ `src/pages/AuthCallback.tsx` - Normalized wallet addresses to lowercase
- ✅ `src/components/profile/ProfileSettings.tsx` - Made save button sticky, prevents form reset

### Database Migrations (READY TO APPLY)
- ✅ `supabase/migrations/20250929151205_3bbcf598-bd62-462a-93fd-53922dba9519.sql` - Updated with LOWER()
- ✅ `supabase/migrations/20251102000000_add_banner_to_public_profile.sql` - Updated with discord_username
- ✅ `supabase/migrations/20251119_fix_wallet_address_case_sensitivity.sql` - **NEW migration with all fixes**

---

## 🚀 Deployment Steps

### Step 1: Apply Database Migration

**Option A: Via Supabase Dashboard (Recommended)**

1. Go to your Supabase project dashboard: https://supabase.com/dashboard
2. Navigate to **SQL Editor** in the left sidebar
3. Click **New Query**
4. Copy the entire contents of `supabase/migrations/20251119_fix_wallet_address_case_sensitivity.sql`
5. Paste into the SQL editor
6. Click **Run** (or press Ctrl/Cmd + Enter)
7. Verify you see: "Success. No rows returned"

**Option B: Via Supabase CLI**

```bash
# From project root
supabase db push
```

This will apply all pending migrations automatically.

---

### Step 2: Verify Migration Applied

Run this query in Supabase SQL Editor to test the fixed functions:

```sql
-- Test with your actual wallet address
SELECT get_safe_user_profile_by_wallet(
  '0xYourWalletAddress'::text,  -- Replace with your wallet (any case)
  '0xYourWalletAddress'::text   -- Same wallet (any case)
);
```

**Expected Result:**
You should see a JSON object with:
- ✅ `wallet_address` field present
- ✅ `discord_username` field present
- ✅ All your private profile data (bio, social links, etc.)

**If you get NULL or missing fields:**
- The migration didn't apply correctly
- Check Supabase logs for errors
- Try running the migration again

---

### Step 3: Test Profile Save

1. **Navigate to your profile**: https://your-app.com/profile
2. **Open browser console** (F12 → Console tab)
3. **Edit your profile**:
   - Change display name
   - Update bio
   - Add social media links
4. **Click "Save Changes"**
5. **Check console output** - You should see:
   ```
   💾 Save button clicked
   📋 Edit form data: { display_name: "...", bio: "...", ... }
   👤 Profile user: { wallet_address: "0x...", ... }
   📤 Updating profile for wallet: 0x...
   ✅ Profile updated successfully. Updated rows: [...]
   🔄 Invalidating caches for: 0x...
   🔄 Force refetching queries for: 0x...
   ```
6. **Refresh the page** (F5)
7. **Verify changes persisted** - Your edits should still be visible

**If changes don't persist:**
- Check console for error messages
- Verify `wallet_address` is in the `profileUser` object
- Check Supabase logs for RLS policy errors

---

### Step 4: Test Discord Connection

1. **Disconnect Discord** (if already connected):
   - Go to profile settings
   - Click "Disconnect Discord"
2. **Clear localStorage** (optional but recommended):
   ```javascript
   // In browser console
   localStorage.removeItem('discord_oauth_wallet');
   ```
3. **Click "Connect Discord"**
4. **Complete OAuth flow** on Discord
5. **Verify success**:
   - You should return to your profile
   - Discord username should appear
   - No "NO MATCHING USER PROFILE FOUND" error
6. **Check public visibility**:
   - Visit your profile in incognito mode
   - Discord username should be visible to others

**If Discord connection fails:**
- Check browser console for errors
- Verify wallet address in localStorage matches your connected wallet
- Check Supabase logs for the AuthCallback error

---

## 🔍 Verification Checklist

After deployment, verify all these work:

- [ ] Profile save persists data after page refresh
- [ ] Console shows `wallet_address` in profileUser object
- [ ] Discord connection completes without errors
- [ ] Discord username visible on public profiles
- [ ] Changes to bio/social links save correctly
- [ ] Save button works on first click (no need to click twice)
- [ ] No console errors related to wallet matching
- [ ] Profile loads correctly with mixed-case wallet addresses (0xAbC)

---

## 🐛 Troubleshooting

### Issue: "Profile updated successfully" but data doesn't save

**Diagnosis:**
```javascript
// In browser console, check profileUser object
console.log(profileUser);
```

**If `wallet_address` is missing:**
- Migration not applied correctly
- Re-run Step 1 (Apply Database Migration)
- Clear browser cache and reload

**If `wallet_address` is present but save still fails:**
- Check Supabase logs for RLS policy errors
- Verify you're logged in with the correct wallet
- Check console for specific error messages

---

### Issue: Discord connection fails

**Diagnosis:**
1. Check `localStorage`:
   ```javascript
   console.log(localStorage.getItem('discord_oauth_wallet'));
   ```
2. Should match your connected wallet (lowercase)

**Fix:**
```javascript
// Manually set if incorrect
localStorage.setItem('discord_oauth_wallet', 'your_wallet_address_lowercase');
```

---

### Issue: Migration fails with "policy already exists"

**This should be fixed** - The migration now includes `DROP POLICY IF EXISTS`.

**If it still occurs:**
1. Manually drop the policies:
   ```sql
   DROP POLICY IF EXISTS "Users can view own profile" ON users;
   DROP POLICY IF EXISTS "Users can update own profile" ON users;
   DROP POLICY IF EXISTS "Public can view public profiles" ON users;
   DROP POLICY IF EXISTS "Users can insert own profile" ON users;
   ```
2. Re-run the migration

---

## 📊 Expected Console Output

### Successful Profile Save

```
💾 Save button clicked
📋 Edit form data: {
  display_name: "My Name",
  bio: "My bio",
  avatar_url: "...",
  ...
}
👤 Profile user: {
  wallet_address: "0xabc123...",
  id: "uuid-here",
  ...
}
📤 Updating profile for wallet: 0xabc123...
✅ Profile updated successfully. Updated rows: [{
  wallet_address: "0xabc123...",
  display_name: "My Name",
  bio: "My bio",
  ...
}]
🔄 Invalidating caches for: 0xabc123...
🔄 Force refetching queries for: 0xabc123...
```

### Successful Discord Connection

```
ProfileSettings: profileUser updated: {
  discord_username: "YourDiscordName#1234",
  discord_id: "123456789"
}
Discord connected successfully!
```

---

## 🎯 What Changed (Technical Details)

### Database Functions (Critical Changes)

**Before (Case-Sensitive):**
```sql
WHERE wallet_address = viewer_wallet  -- ❌ Fails with 0xAbC vs 0xabc
```

**After (Case-Insensitive):**
```sql
WHERE LOWER(wallet_address) = LOWER(viewer_wallet)  -- ✅ Works regardless of case
```

### Public Profile Data

**Before:**
```sql
-- Public data didn't include discord_username
json_build_object(
  'id', u.id,
  'display_name', u.display_name,
  ...
)
```

**After:**
```sql
-- Discord username now visible on all profiles
json_build_object(
  'id', u.id,
  'display_name', u.display_name,
  'discord_username', u.discord_username,  -- ✅ Added
  ...
)
```

### Profile Update Logic

**Before:**
```typescript
// Failed when wallet_address was undefined
await supabase.from("users").update(data)
  .eq("wallet_address", profileUser.wallet_address)
```

**After:**
```typescript
// Fallback to user ID if wallet_address missing
if (profileUser.wallet_address) {
  updateQuery = supabase.from("users").update(data)
    .eq("wallet_address", normalizedAddress).select();
} else if (profileUser.id) {
  updateQuery = supabase.from("users").update(data)
    .eq("id", profileUser.id).select();
}

// Force refetch to sync UI
await queryClient.refetchQueries({ queryKey: ['secure-user-data', cacheKey] });
```

---

## 📝 Migration File Reference

**File:** `supabase/migrations/20251119_fix_wallet_address_case_sensitivity.sql`

**What it does:**
1. Drops existing policies (if any) to prevent conflicts
2. Recreates `get_safe_user_profile()` with LOWER() comparison
3. Recreates `get_safe_user_profile_by_wallet()` with LOWER() comparison
4. Adds `discord_username` to public profile data in both functions
5. Recreates RLS policies with case-insensitive checks

**Size:** ~150 lines  
**Safe to re-run:** Yes (uses DROP IF EXISTS)

---

## ✨ Post-Deployment Benefits

After applying this fix:

- ✅ **Profile saves work reliably** - Data persists across page refreshes
- ✅ **Discord connection works** - No more "user not found" errors
- ✅ **Case-insensitive wallet matching** - Works with any case (0xAbC, 0xabc, 0xABC)
- ✅ **Discord visibility** - Discord usernames visible on public profiles
- ✅ **Better UX** - Sticky save button, immediate UI updates
- ✅ **Comprehensive logging** - Easy to debug future issues
- ✅ **Robust fallback** - Uses user ID if wallet address unavailable

---

## 🚨 Critical Notes

1. **MUST apply migration** - Code changes alone won't fix the issue without database updates
2. **Test in production** - Migration has been tested locally but verify in your environment
3. **Backup recommended** - Always backup your database before running migrations
4. **Monitor logs** - Watch Supabase logs during and after deployment
5. **Clear cache** - Users may need to refresh/clear cache to see fixes

---

## 📞 Support

If issues persist after following this guide:

1. Check browser console for error messages
2. Check Supabase logs for database errors
3. Verify migration applied successfully (Step 2)
4. Test with a fresh incognito window
5. Review the code changes in the files listed above

---

## 📅 Deployment Timeline

**Completed:**
- ✅ Frontend code fixes committed to GitHub
- ✅ Migration files created and tested locally
- ✅ Documentation written

**Pending:**
- ⏳ Apply migration to production Supabase database (Step 1)
- ⏳ Verify profile save functionality (Step 3)
- ⏳ Verify Discord connection (Step 4)
- ⏳ User testing and feedback

**Estimated Time:** 15-30 minutes for complete deployment and verification

---

**Last Updated:** 2024-01-19  
**Migration Version:** 20251119_fix_wallet_address_case_sensitivity
