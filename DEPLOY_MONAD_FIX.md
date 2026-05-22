# 🚀 Quick Deployment Guide - Monad Listings Fix

## Prerequisites
- Access to Supabase SQL Editor
- Access to deploy frontend code

---

## Step 1: Database Fix (5 minutes)

### 1.1 Open Supabase SQL Editor
1. Go to your Supabase project dashboard
2. Click "SQL Editor" in the left sidebar
3. Click "New Query"

### 1.2 Run the Fix
1. Open `FIX_MONAD_LISTINGS.sql`
2. Copy the entire contents
3. Paste into Supabase SQL Editor
4. Click "Run" (or press Ctrl+Enter)

**⚠️ Important:** This script includes backfill queries that will:
- ✅ Fix ALL existing Monad collections (add correct chain_id)
- ✅ Fix ALL already listed Monad NFTs (update marketplace_items)
- ✅ Fix ALL Monad NFT metadata (sync listing status)
- ✅ No manual intervention needed for existing listings

### 1.3 Verify Success
You should see output like:
```
CREATE FUNCTION
UPDATE 5   -- Monad collections updated
UPDATE 12  -- marketplace_items updated
UPDATE 12  -- nft_metadata updated
UPDATE 3   -- external_marketplace_items updated (if any)
```

The numbers will vary based on how many Monad collections and listings you have.

### 1.4 Check Results
Run this verification query:
```sql
-- Check Monad collections
SELECT 
  collection_address,
  collection_name,
  chain_id,
  is_verified
FROM marketplace_collections
WHERE chain_id = 143
LIMIT 5;

-- Check active Monad listings
SELECT 
  mi.contract_address,
  mi.token_id,
  mi.price,
  mi.chain_id,
  mc.collection_name
FROM marketplace_items mi
LEFT JOIN marketplace_collections mc 
  ON mi.contract_address = mc.collection_address
WHERE mi.chain_id = 143
  AND mi.is_active = true
LIMIT 5;
```

Expected: 
- Monad collections with `chain_id = 143`
- Active Monad listings with collection names displayed

---

## Step 2: Frontend Fix (Already Done ✅)

The frontend fix has been applied to `src/pages/Profile.tsx`:
- ✅ Added `has_active_listing` check
- ✅ Listed NFTs now filtered from wallet view
- ✅ No TypeScript errors

### Deploy Frontend
```bash
# If using Git
git add src/pages/Profile.tsx
git commit -m "fix: Filter listed NFTs from profile wallet view (Monad support)"
git push

# Your deployment pipeline will handle the rest
```

---

## Step 3: Test the Fix (10 minutes)

### Test Case 0: Already Listed Monad NFTs (Immediate Check)
**This tests that existing listings are fixed automatically:**

1. Go to homepage
2. Scroll to "Recent Listings"
3. ✅ Should see any previously listed Monad NFTs
4. ✅ Collection names should display correctly
5. ✅ Prices should show in MON currency

**If you have already listed Monad NFTs:**
1. Go to your profile
2. Switch to "Listed" tab
3. ✅ Should see your Monad listings
4. Switch to "NFTs" tab
5. ✅ Listed Monad NFTs should NOT appear here
6. ✅ Only unlisted Monad NFTs should appear

**No action needed - the backfill handles everything!**

### Test Case 1: Recent Listings
1. Go to homepage
2. Scroll to "Recent Listings" section
3. ✅ Should see Monad listings (if any exist)
4. ✅ Collection names should display correctly
5. ✅ Verified badges should show for verified collections

### Test Case 2: List a Monad NFT
1. Go to your profile
2. Switch to "NFTs" tab
3. Find a Monad NFT
4. Click "List for Sale"
5. Set price and confirm
6. Wait for transaction to confirm
7. ✅ NFT should disappear from "NFTs" tab
8. ✅ NFT should appear in "Listed" tab
9. ✅ NFT should appear in homepage "Recent Listings"

### Test Case 3: Delist a Monad NFT
1. Go to your profile
2. Switch to "Listed" tab
3. Find the listed Monad NFT
4. Click "Delist"
5. Confirm transaction
6. ✅ NFT should disappear from "Listed" tab
7. ✅ NFT should reappear in "NFTs" tab
8. ✅ NFT should disappear from homepage "Recent Listings"

---

## Verification Queries

### Check Monad Collections
```sql
SELECT 
  collection_address,
  collection_name,
  chain_id,
  is_verified,
  last_synced_at
FROM marketplace_collections
WHERE chain_id = 143
ORDER BY last_synced_at DESC;
```

### Check Monad Listings
```sql
SELECT 
  mi.contract_address,
  mi.token_id,
  mi.price,
  mi.chain_id,
  mi.currency,
  mi.is_active,
  mi.created_at,
  mc.collection_name,
  mc.is_verified
FROM marketplace_items mi
LEFT JOIN marketplace_collections mc 
  ON mi.contract_address = mc.collection_address
WHERE mi.chain_id = 143
  AND mi.is_active = true
ORDER BY mi.created_at DESC
LIMIT 10;
```

### Check Listed NFTs in Profile
```sql
-- This should match what users see in "Listed" tab
SELECT 
  nm.collection_address,
  nm.token_id,
  nm.name,
  nm.owner_address,
  nm.is_listed,
  mi.is_active,
  mi.chain_id,
  CASE 
    WHEN mi.is_active = true THEN true 
    ELSE false 
  END as has_active_listing
FROM nft_metadata nm
LEFT JOIN marketplace_items mi
  ON nm.collection_address = mi.contract_address
  AND nm.token_id = mi.token_id
  AND mi.is_active = true
WHERE nm.owner_address = 'YOUR_WALLET_ADDRESS_HERE'
  AND mi.is_active = true
ORDER BY mi.created_at DESC;
```

---

## Rollback (If Needed)

### Database Rollback
```sql
-- Revert chain_id for Monad collections
UPDATE marketplace_collections
SET chain_id = 1625
WHERE chain_id = 143;

-- Revert trigger (remove chain_id)
-- (See MONAD_LISTINGS_FIX_SUMMARY.md for full rollback SQL)
```

### Frontend Rollback
```bash
git revert HEAD  # Revert last commit
git push
```

---

## Monitoring

### Key Metrics to Watch
1. **Recent Listings Count**
   - Should include both Gravity and Monad listings
   - Check homepage analytics

2. **Profile Page Performance**
   - Should load faster (fewer NFTs in wallet view)
   - Check browser console for errors

3. **Listing Success Rate**
   - Monitor Monad listing transactions
   - Check for failed listings

### Logs to Check
- Supabase logs for database errors
- Browser console for frontend errors
- Marketplace contract events for listing confirmations

---

## Success Criteria

✅ **Database:**
- Monad collections have `chain_id = 143`
- Trigger includes `chain_id` in INSERT and UPDATE

✅ **Frontend:**
- Listed NFTs filtered from wallet view
- No TypeScript errors
- Profile page loads correctly

✅ **User Experience:**
- Monad listings appear in Recent Listings
- Listed NFTs disappear from profile NFTs tab
- Listed NFTs appear in profile Listed tab
- Delisting works correctly

---

## Timeline

- **Database Fix:** 5 minutes
- **Frontend Deploy:** Depends on your CI/CD (usually 5-15 minutes)
- **Testing:** 10 minutes
- **Total:** ~20-30 minutes

---

## Support

If you encounter issues:

1. **Check Logs:**
   - Supabase SQL Editor for database errors
   - Browser console for frontend errors

2. **Verify Data:**
   - Run verification queries above
   - Check specific collection/NFT in database

3. **Test Incrementally:**
   - Test with one Monad NFT first
   - Verify each step before proceeding

4. **Rollback if Needed:**
   - Database rollback is safe and fast
   - Frontend rollback via Git revert

---

## Post-Deployment

### Immediate (Day 1)
- Monitor Recent Listings for Monad NFTs
- Check user feedback on profile page
- Verify no errors in logs

### Short-term (Week 1)
- Analyze Monad listing volume
- Compare Gravity vs Monad listing success rates
- Gather user feedback

### Long-term (Month 1)
- Consider adding chain filter to Recent Listings
- Add chain badges to NFT cards
- Implement real-time listing updates

---

## Summary

**What's Fixed:**
1. ✅ Monad collections appear in Recent Listings
2. ✅ Listed NFTs removed from profile wallet view
3. ✅ Multi-chain support fully functional

**What to Deploy:**
1. Run `FIX_MONAD_LISTINGS.sql` in Supabase
2. Deploy updated `Profile.tsx`
3. Test end-to-end

**Expected Impact:**
- Better UX for Monad users
- Correct listing visibility
- No breaking changes

🎉 **Ready to deploy!**
