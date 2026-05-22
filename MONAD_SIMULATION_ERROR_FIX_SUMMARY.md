# Monad Listing Simulation Error - FIXED ✅

## Problem

When trying to list Monad NFTs, users were getting a **simulation error** that prevented the listing transaction from being submitted.

## Root Cause

The approval logic was using `approve()` which:
- Only approves a single token ID
- Can fail if `setApprovalForAll` is already set for the marketplace
- Doesn't check if approval already exists before trying to approve

**Code before:**
```typescript
await writeContractAsync({
  functionName: "approve",  // ❌ Single token approval
  args: [marketplaceAddress, tokenId],
});
```

## Solution

Created a new `useNFTApproval` hook that:
1. ✅ Checks `isApprovedForAll` status first
2. ✅ Uses `setApprovalForAll` instead of `approve`
3. ✅ Skips approval if marketplace is already approved
4. ✅ Approves ALL tokens in collection (better UX)

**Code after:**
```typescript
const { isApprovedForAll, approveAll, refetchApproval } = useNFTApproval(
  collectionAddress,
  userAddress,
  marketplaceAddress
);

// In listing flow:
await refetchApproval();
if (!isApprovedForAll) {
  await approveAll(); // Uses setApprovalForAll
} else {
  // Skip - already approved!
}
```

## Changes Made

### 1. New Hook: `src/hooks/useNFTApproval.ts`
- Checks `isApprovedForAll` status
- Provides `approveAll()` function using `setApprovalForAll`
- Returns approval status and pending state

### 2. Updated: `src/pages/NFTProfile.tsx`
- Added `useNFTApproval` hook
- Determines correct marketplace address (Monad vs Gravity)
- Checks approval before listing
- Skips approval step if already approved
- Shows "Already Approved" message for better UX

## Benefits

### ✅ Fixes Simulation Error
- No more simulation errors when listing Monad NFTs
- Proper approval check prevents conflicts

### ✅ Better User Experience
- **First listing:** Approves marketplace once for all tokens
- **Second listing:** Skips approval (already approved)
- **Faster:** No redundant approval transactions
- **Cheaper:** Saves gas on subsequent listings

### ✅ Cleaner Code
- Reusable hook for approval logic
- Consistent approval flow across components
- Easy to maintain and test

## Testing

### Test 1: First Time Listing
```
1. User lists Monad NFT from collection
2. Sees "Step 1/2: Approve NFT"
3. Approves marketplace (setApprovalForAll)
4. Sees "Approval Confirmed"
5. Lists NFT successfully ✅
```

### Test 2: Second Listing (Same Collection)
```
1. User lists another Monad NFT from same collection
2. Sees "Already Approved" message
3. Skips approval step
4. Lists NFT immediately ✅
```

### Test 3: Different Collection
```
1. User lists NFT from different Monad collection
2. Sees "Step 1/2: Approve NFT" (new collection)
3. Approves marketplace
4. Lists NFT successfully ✅
```

## Deployment

**Status:** ✅ Deployed

**Commit:** `e65ce171`

**Files Changed:**
- `src/hooks/useNFTApproval.ts` (new)
- `src/pages/NFTProfile.tsx` (updated)
- `FIX_MONAD_LISTING_SIMULATION_ERROR.md` (documentation)

## How to Verify

1. **Go to a Monad NFT page**
   - Navigate to any Monad NFT you own
   - Click "List for Sale"

2. **First Listing:**
   - Should see approval step
   - Should complete without simulation error
   - NFT should be listed successfully

3. **Second Listing:**
   - List another NFT from same collection
   - Should see "Already Approved" message
   - Should skip approval and list immediately

4. **Check Approval Status:**
   ```typescript
   // In browser console
   // Check if marketplace is approved
   const isApproved = await publicClient.readContract({
     address: collectionAddress,
     abi: NFT_COLLECTION_ABI,
     functionName: 'isApprovedForAll',
     args: [userAddress, marketplaceAddress],
   });
   console.log('Marketplace approved:', isApproved);
   ```

## Technical Details

### Monad Marketplace Address
```
0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc
```

### Approval Methods Comparison

| Method | Scope | Use Case | Issues |
|--------|-------|----------|--------|
| `approve(operator, tokenId)` | Single token | One-time transfer | ❌ Fails if setApprovalForAll set |
| `setApprovalForAll(operator, true)` | All tokens | Marketplace listing | ✅ Works always |

### Why setApprovalForAll is Better

1. **Approves once, list many:** User approves marketplace once, can list unlimited NFTs from that collection
2. **No conflicts:** Works regardless of previous approval state
3. **Standard practice:** Used by OpenSea, Blur, and all major marketplaces
4. **Better UX:** Fewer transactions for users who list multiple NFTs

## Troubleshooting

### Issue: Still getting simulation error

**Solution:**
1. Clear browser cache
2. Hard refresh (Ctrl+Shift+R)
3. Disconnect and reconnect wallet
4. Try again

### Issue: Approval transaction fails

**Solution:**
1. Check you have enough gas (MON for Monad)
2. Check you're on the correct network (Monad chain ID: 143)
3. Check you own the NFT
4. Try increasing gas limit

### Issue: "Already Approved" but can't list

**Solution:**
```typescript
// Revoke approval and re-approve
await writeContractAsync({
  address: collectionAddress,
  abi: NFT_COLLECTION_ABI,
  functionName: 'setApprovalForAll',
  args: [marketplaceAddress, false], // Revoke
});

// Then approve again
await writeContractAsync({
  address: collectionAddress,
  abi: NFT_COLLECTION_ABI,
  functionName: 'setApprovalForAll',
  args: [marketplaceAddress, true], // Approve
});
```

## Summary

**Before:**
- ❌ Simulation error when listing Monad NFTs
- ❌ Used `approve()` for single token
- ❌ No approval status check
- ❌ Redundant approvals for each listing

**After:**
- ✅ No simulation errors
- ✅ Uses `setApprovalForAll` for all tokens
- ✅ Checks approval status first
- ✅ Skips approval if already approved
- ✅ Better UX and lower gas costs

**Result:** Monad NFT listing now works smoothly! 🎉
