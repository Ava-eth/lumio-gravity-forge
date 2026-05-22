# 🧪 Monad Listing Flow - End-to-End Test Guide

## Overview

This document provides a comprehensive end-to-end test of the Monad NFT listing flow, covering every step from minting to delisting.

---

## Prerequisites

Before testing, ensure:
- ✅ `FIX_MONAD_LISTINGS.sql` has been run in Supabase
- ✅ Frontend code deployed (Profile.tsx fix)
- ✅ Wallet connected with MON tokens
- ✅ At least one Monad collection deployed
- ✅ At least one Monad NFT minted

---

## Test Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│  1. MINT MONAD NFT                                          │
│     ↓                                                        │
│  2. VERIFY NFT IN PROFILE (NFTs Tab)                       │
│     ↓                                                        │
│  3. LIST NFT ON MARKETPLACE                                 │
│     ↓                                                        │
│  4. VERIFY LISTING IN DATABASE                              │
│     ↓                                                        │
│  5. VERIFY NFT REMOVED FROM PROFILE (NFTs Tab)             │
│     ↓                                                        │
│  6. VERIFY NFT IN PROFILE (Listed Tab)                     │
│     ↓                                                        │
│  7. VERIFY LISTING IN RECENT LISTINGS (Homepage)            │
│     ↓                                                        │
│  8. DELIST NFT                                              │
│     ↓                                                        │
│  9. VERIFY NFT BACK IN PROFILE (NFTs Tab)                  │
│     ↓                                                        │
│ 10. VERIFY LISTING REMOVED FROM RECENT LISTINGS            │
└─────────────────────────────────────────────────────────────┘
```

---

## Step-by-Step Test

### Step 1: Mint Monad NFT

**Action:**
1. Go to your profile
2. Select a Monad collection
3. Click "Mint NFTs"
4. Mint 1 NFT
5. Wait for transaction confirmation

**Expected Result:**
- ✅ Transaction succeeds on Monad chain
- ✅ NFT appears in profile "NFTs" tab
- ✅ NFT shows Monad chain badge

**Database Check:**
```sql
-- Check NFT was created
SELECT 
  collection_address,
  token_id,
  name,
  owner_address,
  is_listed,
  chain_id
FROM nft_metadata
WHERE collection_address = 'YOUR_COLLECTION_ADDRESS'
  AND token_id = YOUR_TOKEN_ID;
```

**Expected:**
- `owner_address` = your wallet address
- `is_listed` = false
- `chain_id` = 143 (Monad)

---

### Step 2: Verify NFT in Profile (NFTs Tab)

**Action:**
1. Go to your profile
2. Click "NFTs" tab
3. Find the minted Monad NFT

**Expected Result:**
- ✅ NFT appears in the list
- ✅ Shows Monad chain badge
- ✅ "List for Sale" button visible
- ✅ No "Delist" button (not listed yet)

**Code Flow:**
```typescript
// Profile.tsx
const walletNFTs = useMemo(() => {
  for (const nft of lumioNFTs) {
    const hasActiveListing = (nft as any).has_active_listing === true;
    
    // Skip listed NFTs
    if (hasActiveListing) continue; // ← Should NOT skip (not listed yet)
    
    merged.push(nft); // ← Should include this NFT
  }
})
```

---

### Step 3: List NFT on Marketplace

**Action:**
1. Click on the Monad NFT
2. Click "List for Sale"
3. Enter price (e.g., 10 MON)
4. Confirm transaction
5. Wait for confirmation

**Expected Result:**
- ✅ Wallet switches to Monad chain (if not already)
- ✅ Transaction prompt shows correct marketplace contract
- ✅ Transaction succeeds
- ✅ Toast notification: "NFT Listed on Monad marketplace"

**Code Flow:**
```typescript
// useMarketplace.ts - listNFT()

// 1. Detect NFT's chain
const target = await getMarketplaceForNFT(collectionAddress, tokenId)
// → Returns: { chain: monadChain, address: MONAD_MARKETPLACE, currency: 'MON' }

// 2. Switch to Monad if needed
if (chain?.id !== targetChain.id) {
  await switchChainAsync({ chainId: monadChain.id })
}

// 3. Call marketplace contract on Monad
await writeContractAsync({
  address: MONAD_MARKETPLACE,
  functionName: 'listNFT',
  args: [collection, tokenId, price, false, '0x0...'],
  chain: monadChain,
})

// 4. Update database
await supabase.from('nft_metadata').update({
  seller_address: userAddress,
  owner_address: MONAD_MARKETPLACE, // ← NFT now owned by marketplace
  is_listed: true,
  price: priceInMON,
  marketplace_contract: MONAD_MARKETPLACE,
})

// 5. Insert into marketplace_items
await supabase.from('marketplace_items').upsert({
  contract_address: collection,
  token_id: tokenId,
  seller_wallet_address: userAddress,
  price: priceInMON,
  currency: 'MON',
  listing_type: 'fixed_price',
  is_active: true,
  chain_id: 143, // ← Monad chain ID
  marketplace_contract: MONAD_MARKETPLACE,
})
```

---

### Step 4: Verify Listing in Database

**Database Check:**
```sql
-- Check nft_metadata
SELECT 
  collection_address,
  token_id,
  owner_address,
  seller_address,
  is_listed,
  price,
  marketplace_contract,
  chain_id
FROM nft_metadata
WHERE collection_address = 'YOUR_COLLECTION_ADDRESS'
  AND token_id = YOUR_TOKEN_ID;
```

**Expected:**
- `owner_address` = Monad marketplace contract
- `seller_address` = your wallet address
- `is_listed` = true
- `price` = 10 (or your price)
- `marketplace_contract` = Monad marketplace address
- `chain_id` = 143

```sql
-- Check marketplace_items
SELECT 
  contract_address,
  token_id,
  seller_wallet_address,
  price,
  currency,
  is_active,
  chain_id,
  marketplace_contract,
  created_at
FROM marketplace_items
WHERE contract_address = 'YOUR_COLLECTION_ADDRESS'
  AND token_id = YOUR_TOKEN_ID;
```

**Expected:**
- `seller_wallet_address` = your wallet address
- `price` = 10
- `currency` = 'MON'
- `is_active` = true
- `chain_id` = 143
- `marketplace_contract` = Monad marketplace address

```sql
-- Check nft_enriched_view
SELECT 
  collection_address,
  token_id,
  owner_address,
  has_active_listing,
  lumio_is_active,
  lumio_marketplace_price,
  chain_id
FROM nft_enriched_view
WHERE collection_address = 'YOUR_COLLECTION_ADDRESS'
  AND token_id = YOUR_TOKEN_ID;
```

**Expected:**
- `has_active_listing` = true
- `lumio_is_active` = true
- `lumio_marketplace_price` = 10

---

### Step 5: Verify NFT Removed from Profile (NFTs Tab)

**Action:**
1. Go to your profile
2. Click "NFTs" tab
3. Look for the listed NFT

**Expected Result:**
- ✅ NFT does NOT appear in the list
- ✅ Only unlisted NFTs shown
- ✅ NFT count decreased by 1

**Code Flow:**
```typescript
// Profile.tsx
const walletNFTs = useMemo(() => {
  for (const nft of lumioNFTs) {
    const hasActiveListing = (nft as any).has_active_listing === true;
    
    // Skip listed NFTs
    if (hasActiveListing) continue; // ← Should SKIP (now listed)
    
    merged.push(nft); // ← Should NOT include this NFT
  }
})
```

**If NFT still appears:**
- ❌ Check `has_active_listing` in database
- ❌ Check Profile.tsx has the fix applied
- ❌ Hard refresh browser (Ctrl+Shift+R)

---

### Step 6: Verify NFT in Profile (Listed Tab)

**Action:**
1. Go to your profile
2. Click "Listed" tab
3. Find the listed NFT

**Expected Result:**
- ✅ NFT appears in the list
- ✅ Shows price: "10 MON"
- ✅ Shows Monad chain badge
- ✅ "Delist" button visible
- ✅ "Edit Price" button visible (if implemented)

**Code Flow:**
```typescript
// Profile.tsx uses useUserListedNFTsFast()
const { data: listedNFTs } = await supabase
  .from('nft_enriched_view')
  .select('...')
  .eq('owner_address', walletAddress)
  .eq('has_active_listing', true) // ← Filters for listed NFTs only
```

---

### Step 7: Verify Listing in Recent Listings (Homepage)

**Action:**
1. Go to homepage
2. Scroll to "Recent Listings" section
3. Find your listed NFT

**Expected Result:**
- ✅ NFT appears in Recent Listings
- ✅ Shows collection name (not "Unknown Collection")
- ✅ Shows price: "10 MON"
- ✅ Shows Monad chain badge
- ✅ Shows verification badge (if collection is verified)
- ✅ Sorted by listing time (most recent first)

**Code Flow:**
```typescript
// useRecentListings.ts
const { data: lumioItems } = await supabase
  .from('marketplace_items')
  .select('..., chain_id')
  .eq('is_active', true)
  .eq('listing_type', 'fixed_price')
  .order('created_at', { ascending: false })

// Join with marketplace_collections
const collectionMap = new Map(
  collectionResults.flatMap(r => r.data || [])
    .map(c => [c.collection_address.toLowerCase(), c])
)

// Transform
const lumioListings = lumioItems.map(item => ({
  collection_address: item.contract_address,
  token_id: item.token_id,
  price: item.price,
  collection_name: collectionMap.get(addr)?.collection_name, // ← Should find name
  is_verified: collectionMap.get(addr)?.is_verified,
  chain_id: item.chain_id, // ← Should be 143
}))
```

**Database Check:**
```sql
-- This is what useRecentListings queries
SELECT 
  mi.contract_address,
  mi.token_id,
  mi.price,
  mi.currency,
  mi.chain_id,
  mi.created_at,
  mc.collection_name,
  mc.is_verified
FROM marketplace_items mi
LEFT JOIN marketplace_collections mc 
  ON mi.contract_address = mc.collection_address
WHERE mi.is_active = true
  AND mi.listing_type = 'fixed_price'
  AND mi.chain_id = 143
ORDER BY mi.created_at DESC
LIMIT 20;
```

**Expected:**
- Your listing appears
- `collection_name` is NOT NULL
- `is_verified` matches your collection status

**If collection name is missing:**
- ❌ Check `marketplace_collections.chain_id` for your collection
- ❌ Run backfill query from `FIX_MONAD_LISTINGS.sql`

---

### Step 8: Delist NFT

**Action:**
1. Go to your profile
2. Click "Listed" tab
3. Find the listed NFT
4. Click "Delist"
5. Confirm transaction
6. Wait for confirmation

**Expected Result:**
- ✅ Wallet on Monad chain (or switches automatically)
- ✅ Transaction succeeds
- ✅ Toast notification: "NFT Delisted"

**Code Flow:**
```typescript
// useMarketplace.ts - delistNFT()

// 1. Detect marketplace
const marketplace = await getMarketplaceForNFT(collection, tokenId)
// → Returns Monad marketplace

// 2. Call delist
await writeContractAsync({
  address: MONAD_MARKETPLACE,
  functionName: 'delistNFT',
  args: [collection, tokenId],
  chain: monadChain,
})

// 3. Update database
await supabase.from('nft_metadata').update({
  owner_address: userAddress, // ← Back to user
  is_listed: false,
  price: null,
  marketplace_contract: null,
})
```

---

### Step 9: Verify NFT Back in Profile (NFTs Tab)

**Action:**
1. Go to your profile
2. Click "NFTs" tab
3. Find the delisted NFT

**Expected Result:**
- ✅ NFT appears in the list again
- ✅ Shows Monad chain badge
- ✅ "List for Sale" button visible
- ✅ No "Delist" button

**Database Check:**
```sql
SELECT 
  collection_address,
  token_id,
  owner_address,
  is_listed,
  has_active_listing
FROM nft_enriched_view
WHERE collection_address = 'YOUR_COLLECTION_ADDRESS'
  AND token_id = YOUR_TOKEN_ID;
```

**Expected:**
- `owner_address` = your wallet address
- `is_listed` = false
- `has_active_listing` = false

---

### Step 10: Verify Listing Removed from Recent Listings

**Action:**
1. Go to homepage
2. Scroll to "Recent Listings"
3. Look for your NFT

**Expected Result:**
- ✅ NFT does NOT appear in Recent Listings
- ✅ Only active listings shown

**Database Check:**
```sql
SELECT 
  contract_address,
  token_id,
  is_active
FROM marketplace_items
WHERE contract_address = 'YOUR_COLLECTION_ADDRESS'
  AND token_id = YOUR_TOKEN_ID;
```

**Expected:**
- `is_active` = false (or row deleted)

---

## Edge Cases to Test

### Edge Case 1: List → Refresh Page → Check Profile
**Test:** List NFT, then hard refresh profile page
**Expected:** NFT should NOT appear in NFTs tab, should appear in Listed tab

### Edge Case 2: List → Switch Wallet → Check Homepage
**Test:** List NFT, switch to different wallet, check Recent Listings
**Expected:** Listing should still appear with correct seller address

### Edge Case 3: List → Buy (Different Wallet) → Check Profile
**Test:** List NFT, buy with different wallet, check original owner's profile
**Expected:** NFT removed from Listed tab, not in NFTs tab (sold)

### Edge Case 4: Multiple Monad NFTs
**Test:** List 3 Monad NFTs from same collection
**Expected:** All 3 appear in Recent Listings with collection name

### Edge Case 5: Monad + Gravity Listings
**Test:** List 1 Monad NFT and 1 Gravity NFT
**Expected:** Both appear in Recent Listings, sorted by time

---

## Common Issues & Solutions

### Issue 1: NFT Still in NFTs Tab After Listing
**Cause:** Profile.tsx fix not applied or cache not cleared
**Solution:**
1. Check `has_active_listing` in database (should be true)
2. Hard refresh browser (Ctrl+Shift+R)
3. Verify Profile.tsx has the fix
4. Check browser console for errors

### Issue 2: Collection Name Shows "Unknown Collection"
**Cause:** `marketplace_collections.chain_id` incorrect
**Solution:**
1. Run backfill query from `FIX_MONAD_LISTINGS.sql`
2. Check `marketplace_collections` table
3. Verify `chain_id = 143` for Monad collections

### Issue 3: Listing Not in Recent Listings
**Cause:** `marketplace_items.chain_id` incorrect or `is_active = false`
**Solution:**
1. Check `marketplace_items` table
2. Verify `chain_id = 143` and `is_active = true`
3. Run backfill query if needed

### Issue 4: Wrong Currency (Shows G instead of MON)
**Cause:** `marketplace_items.currency` incorrect
**Solution:**
1. Check `marketplace_items.currency` (should be 'MON')
2. Relist the NFT (will use correct currency)

### Issue 5: Transaction Fails on Wrong Chain
**Cause:** Wallet not switched to Monad
**Solution:**
1. Manually switch to Monad in wallet
2. Try listing again
3. Check `getMarketplaceForNFT()` returns correct chain

---

## Performance Benchmarks

| Operation | Expected Time | Notes |
|-----------|---------------|-------|
| Mint NFT | 5-10s | Monad block time |
| List NFT | 5-10s | Includes chain switch |
| Database sync | <1s | Automatic |
| Profile refresh | <2s | Database query |
| Recent Listings update | <3s | Multi-chain query |
| Delist NFT | 5-10s | Monad transaction |

---

## Success Criteria

✅ **All steps pass without errors**
✅ **NFT appears/disappears from correct tabs**
✅ **Recent Listings shows Monad NFTs with collection names**
✅ **Database has correct chain_id (143) everywhere**
✅ **Currency shows as MON (not G)**
✅ **Chain badges display correctly**
✅ **Verification badges show for verified collections**

---

## Automated Test Script (Optional)

```typescript
// test-monad-listing.ts
import { test, expect } from '@playwright/test';

test('Monad NFT listing E2E', async ({ page }) => {
  // 1. Connect wallet
  await page.goto('/profile');
  await page.click('[data-testid="connect-wallet"]');
  
  // 2. Mint NFT
  await page.click('[data-testid="mint-nft"]');
  await page.fill('[data-testid="mint-amount"]', '1');
  await page.click('[data-testid="confirm-mint"]');
  await page.waitForSelector('[data-testid="mint-success"]');
  
  // 3. Verify in NFTs tab
  await page.click('[data-testid="nfts-tab"]');
  await expect(page.locator('[data-testid="nft-card"]')).toBeVisible();
  
  // 4. List NFT
  await page.click('[data-testid="nft-card"]');
  await page.click('[data-testid="list-for-sale"]');
  await page.fill('[data-testid="list-price"]', '10');
  await page.click('[data-testid="confirm-list"]');
  await page.waitForSelector('[data-testid="list-success"]');
  
  // 5. Verify NOT in NFTs tab
  await page.click('[data-testid="nfts-tab"]');
  await expect(page.locator('[data-testid="nft-card"]')).not.toBeVisible();
  
  // 6. Verify in Listed tab
  await page.click('[data-testid="listed-tab"]');
  await expect(page.locator('[data-testid="listed-nft-card"]')).toBeVisible();
  
  // 7. Verify in Recent Listings
  await page.goto('/');
  await expect(page.locator('[data-testid="recent-listing"]')).toBeVisible();
  
  // 8. Delist
  await page.goto('/profile');
  await page.click('[data-testid="listed-tab"]');
  await page.click('[data-testid="delist-button"]');
  await page.click('[data-testid="confirm-delist"]');
  await page.waitForSelector('[data-testid="delist-success"]');
  
  // 9. Verify back in NFTs tab
  await page.click('[data-testid="nfts-tab"]');
  await expect(page.locator('[data-testid="nft-card"]')).toBeVisible();
});
```

---

## Summary

This E2E test covers the complete Monad listing flow:
1. ✅ Mint → NFT in wallet
2. ✅ List → NFT removed from wallet, added to listings
3. ✅ Verify → Database correct, Recent Listings shows it
4. ✅ Delist → NFT back in wallet, removed from listings

**All components working together:**
- Frontend: Profile.tsx filtering
- Backend: Database triggers and views
- Smart Contracts: Monad marketplace
- Multi-chain: Correct chain detection

**Test this flow to ensure everything works!** 🧪
