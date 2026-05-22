# 🚀 Deploy Monad Delist Fix - Action Plan

## ✅ Status: Ready to Deploy

**Commits:**
- `dae8c146` - Main fix (code changes)
- `df443a8b` - Documentation

**Files Changed:**
- `src/pages/Profile.tsx` - UI improvements
- `src/hooks/useMarketplace.ts` - Backend improvements
- `FIX_MONAD_DELIST_ISSUE.sql` - Database migration
- Documentation files (guides, summaries, visual guides)

---

## 📋 Deployment Steps

### Step 1: Database Migration (5 minutes)

1. **Open Supabase Dashboard**
   - Go to: https://supabase.com/dashboard
   - Select your project

2. **Run SQL Migration**
   - Navigate to: SQL Editor
   - Copy entire contents of `FIX_MONAD_DELIST_ISSUE.sql`
   - Paste and click "Run"

3. **Verify Results**
   - Check the summary output at the end
   - Should show counts of:
     - `active_monad_listings`
     - `nfts_marked_as_listed`
     - `metadata_marked_as_listed`
   - All counts should match

**Expected Output:**
```
MONAD LISTINGS FIX SUMMARY
┌─────────────────────────┬───────┐
│ active_monad_listings   │ X     │
│ nfts_marked_as_listed   │ X     │
│ metadata_marked_as_listed│ X    │
└─────────────────────────┴───────┘
```

### Step 2: Frontend Deployment (Automatic)

**Status:** ✅ Already deployed via git push

The frontend changes are automatically deployed when you push to main:
```bash
git log --oneline -2
# df443a8b docs: Add comprehensive Monad delist fix documentation
# dae8c146 fix: Monad listing delist capabilities and profile display
```

**If using Vercel/Netlify:**
- Check deployment status in dashboard
- Wait for build to complete (~2-5 minutes)
- Verify deployment succeeded

**If self-hosted:**
```bash
# Pull latest changes
git pull origin main

# Rebuild and restart
npm run build
pm2 restart lumio-gravity-forge
```

### Step 3: Verification (10 minutes)

#### Test 1: List a Monad NFT
```
1. Go to your profile
2. Navigate to "NFTs" tab
3. Find a Monad NFT (chain badge shows "Monad")
4. Click "List for Sale"
5. Set price (e.g., 10 MON)
6. Confirm transaction
7. ✅ Verify NFT disappears from "NFTs" tab
8. ✅ Verify NFT appears in "Listed" tab
```

#### Test 2: Check Delist Button Visibility
```
1. Go to "Listed" tab
2. ✅ Verify delist button is visible on each listing
3. Switch to list view (icon in top right)
4. ✅ Verify delist button is visible in list view
5. Switch back to grid view
6. ✅ Verify button is in price overlay (not hover-only)
```

#### Test 3: Delist the NFT
```
1. In "Listed" tab, find your Monad NFT
2. Click "Delist" button
3. Confirm transaction
4. ✅ Verify NFT disappears from "Listed" tab
5. ✅ Verify NFT reappears in "NFTs" tab
6. ✅ Verify no manual refresh was needed
```

#### Test 4: Database Verification
```sql
-- Run in Supabase SQL Editor

-- Check the NFT is no longer listed
SELECT 
  nm.collection_address,
  nm.token_id,
  nm.is_listed,
  nm.owner_address,
  mi.is_active as marketplace_active,
  nev.has_active_listing
FROM nft_metadata nm
LEFT JOIN marketplace_items mi 
  ON nm.collection_address = mi.contract_address 
  AND nm.token_id = mi.token_id
LEFT JOIN nft_enriched_view nev
  ON nm.collection_address = nev.collection_address
  AND nm.token_id = nev.token_id
WHERE nm.collection_address = 'YOUR_COLLECTION_ADDRESS'
  AND nm.token_id = YOUR_TOKEN_ID;

-- Expected result:
-- is_listed: false
-- marketplace_active: false
-- has_active_listing: false
-- owner_address: YOUR_WALLET (not marketplace)
```

---

## 🎯 Success Criteria

All of these must pass:

### Listing Flow
- [ ] Listed Monad NFT disappears from "NFTs" tab
- [ ] Listed Monad NFT appears in "Listed" tab
- [ ] Delist button is visible (not hover-only)
- [ ] Database: `marketplace_items.is_active = true`
- [ ] Database: `nft_metadata.is_listed = true`
- [ ] Database: `nft_enriched_view.has_active_listing = true`

### Delisting Flow
- [ ] Delist button visible in grid view
- [ ] Delist button visible in list view
- [ ] Delist transaction succeeds
- [ ] Delisted NFT disappears from "Listed" tab
- [ ] Delisted NFT appears in "NFTs" tab
- [ ] Database: `marketplace_items.is_active = false`
- [ ] Database: `nft_metadata.is_listed = false`
- [ ] Database: `nft_enriched_view.has_active_listing = false`

### UI/UX
- [ ] No manual refresh needed
- [ ] Instant UI updates after list/delist
- [ ] Delist button easy to find
- [ ] Works in both grid and list views
- [ ] No console errors

---

## 🐛 Troubleshooting

### Issue: SQL migration fails

**Error:** `relation "marketplace_items" does not exist`

**Solution:**
```sql
-- Check if table exists
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name = 'marketplace_items';

-- If missing, you need to run earlier migrations first
```

### Issue: Listed NFT still in "NFTs" tab

**Diagnosis:**
```sql
-- Check has_active_listing flag
SELECT 
  collection_address,
  token_id,
  has_active_listing,
  lumio_is_active,
  external_is_active
FROM nft_enriched_view
WHERE collection_address = 'YOUR_COLLECTION'
  AND token_id = YOUR_TOKEN_ID;
```

**Solution:**
- If `has_active_listing = false` but should be true:
  - Re-run `FIX_MONAD_DELIST_ISSUE.sql`
  - Check `marketplace_items` has entry with `is_active = true`

### Issue: Delist button not visible

**Solution:**
1. Hard refresh browser (Ctrl+Shift+R)
2. Clear browser cache
3. Check browser console for errors
4. Verify you're the owner of the NFT
5. Verify you're on the "Listed" tab

### Issue: Delist transaction fails

**Common causes:**
1. Wrong network (should auto-switch to Monad)
2. Insufficient gas
3. NFT not actually listed on-chain

**Debug:**
```typescript
// In browser console
localStorage.setItem('DEBUG', 'true')
// Then try delisting again and check console logs
```

### Issue: After delist, NFT doesn't reappear

**Diagnosis:**
```sql
-- Check nft_metadata
SELECT 
  collection_address,
  token_id,
  owner_address,
  is_listed,
  marketplace_contract
FROM nft_metadata
WHERE collection_address = 'YOUR_COLLECTION'
  AND token_id = YOUR_TOKEN_ID;
```

**Solution:**
```sql
-- If owner_address is still marketplace:
UPDATE nft_metadata
SET 
  owner_address = 'YOUR_WALLET_ADDRESS',
  is_listed = false,
  marketplace_contract = NULL,
  seller_address = NULL
WHERE collection_address = 'YOUR_COLLECTION'
  AND token_id = YOUR_TOKEN_ID;
```

---

## 📊 Monitoring

### Key Metrics to Watch

1. **Listing Success Rate**
   ```sql
   -- Count successful listings in last 24h
   SELECT COUNT(*) 
   FROM marketplace_items 
   WHERE chain_id = 143 
     AND created_at > NOW() - INTERVAL '24 hours';
   ```

2. **Delist Success Rate**
   ```sql
   -- Count delisted items in last 24h
   SELECT COUNT(*) 
   FROM marketplace_items 
   WHERE chain_id = 143 
     AND is_active = false
     AND updated_at > NOW() - INTERVAL '24 hours';
   ```

3. **Data Consistency**
   ```sql
   -- Check for inconsistencies
   SELECT COUNT(*) as inconsistent_nfts
   FROM nft_metadata nm
   LEFT JOIN marketplace_items mi 
     ON nm.collection_address = mi.contract_address 
     AND nm.token_id = mi.token_id
   WHERE nm.is_listed = true 
     AND (mi.is_active IS NULL OR mi.is_active = false);
   
   -- Should be 0
   ```

### Error Tracking

Monitor these in your error tracking tool (Sentry, etc.):
- `Delist error:` - Failed delist transactions
- `List NFT error:` - Failed listing transactions
- `marketplace_items upsert failed` - Database sync issues

---

## 📚 Documentation Reference

- **Quick Summary:** `MONAD_DELIST_SUMMARY.md`
- **Detailed Guide:** `MONAD_DELIST_FIX_GUIDE.md`
- **Visual Guide:** `MONAD_DELIST_VISUAL_GUIDE.md`
- **SQL Migration:** `FIX_MONAD_DELIST_ISSUE.sql`
- **E2E Test Plan:** `MONAD_LISTING_E2E_TEST.md`

---

## ✅ Post-Deployment Checklist

After deployment, verify:

- [ ] SQL migration ran successfully
- [ ] Frontend deployed successfully
- [ ] Test listing flow works
- [ ] Test delisting flow works
- [ ] Delist button visible in both views
- [ ] Database stays in sync
- [ ] No console errors
- [ ] No user reports of issues
- [ ] Monitoring shows healthy metrics

---

## 🎉 Deployment Complete!

Once all checks pass, the Monad delist functionality is fully operational.

**What's Fixed:**
✅ Listed Monad NFTs hidden from wallet view  
✅ Listed Monad NFTs visible in "Listed" tab  
✅ Delist button always visible (not hover-only)  
✅ Delist button in list view  
✅ Complete database sync on list/delist  
✅ Instant UI updates (no refresh needed)  

**Next Steps:**
- Monitor for any user reports
- Check error logs for issues
- Verify metrics are healthy
- Consider adding analytics tracking for list/delist events

---

## 📞 Support

If issues persist after deployment:

1. Check troubleshooting section above
2. Review browser console logs
3. Check Supabase logs for database errors
4. Review deployment logs for build errors
5. Test with different wallets/NFTs

**Emergency Rollback:**
```bash
# If critical issues, rollback to previous commit
git revert dae8c146
git push origin main
```

---

**Deployment Date:** _[Fill in after deployment]_  
**Deployed By:** _[Your name]_  
**Status:** _[Success/Issues]_  
**Notes:** _[Any observations]_
