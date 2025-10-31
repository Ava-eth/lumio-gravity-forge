# Gravity Explorer Metadata Display Fix 🔧

## Problem Summary

**Issue**: NFT metadata displays correctly on Lumio Marketplace but does NOT appear on Gravity Explorer.

**Root Cause**: The `baseURI_` variable in the smart contract was **private**, and the `_baseURI()` function was **internal**, making it impossible for Gravity Explorer to read the base URI from the blockchain.

---

## What Was Fixed

### 1. Added Public BaseURI Getter Function

**File**: `supabase/functions/deploy-nft-contract/index.ts`

**Added**:
```solidity
/// @notice Public getter for baseURI (for explorers to read)
function baseURI() public view returns (string memory) {
    return baseURI_;
}
```

**Why**: Gravity Explorer needs a **public** function to read the baseURI. The previous `_baseURI()` function was **internal** (only accessible within the contract), so explorers couldn't call it to fetch metadata.

### 2. Updated ABI Configuration

**File**: `src/config/contracts.ts`

**Added**:
```typescript
{
  "inputs": [],
  "name": "baseURI",
  "outputs": [{"internalType": "string", "name": "", "type": "string"}],
  "stateMutability": "view",
  "type": "function"
}
```

**Why**: Frontend and explorers need the ABI entry to know they can call the `baseURI()` function.

### 3. Created Metadata Explorer Fix Component

**File**: `src/components/profile/MetadataExplorerFix.tsx`

A workaround component that converts IPFS URLs to HTTP gateway format since the deployed factory doesn't have the public baseURI() function.

---

## How Gravity Explorer Fetches Metadata

1. **Explorer calls `tokenURI(tokenId)` on contract**
   - Contract returns: `ipfs://CID/0.json` or `https://.../0.json`

2. **Explorer needs to verify the base URI** (for display purposes)
   - Explorer calls `baseURI()` on contract
   - ❌ **BEFORE FIX**: Function didn't exist → Explorer shows "No metadata"
   - ✅ **AFTER FIX**: Function returns `ipfs://CID/` → Explorer can fetch metadata

3. **Explorer fetches the JSON file**
   - Uses the URL returned by `tokenURI()`
   - Parses name, description, image, attributes
   - Displays NFT metadata

---

## Impact on Existing vs New Collections

### ⚠️ Existing Collections (Deployed Before This Fix)

**Status**: Will still NOT show metadata on Gravity Explorer

**Why**: Smart contracts are **immutable** once deployed. The old contracts don't have the public `baseURI()` function.

**Solution**: Use the **MetadataExplorerFix** component to convert IPFS URLs to HTTP gateway format

### ✅ New Collections (Deployed After Factory Upgrade)

**Status**: Will show metadata correctly on BOTH Lumio Marketplace AND Gravity Explorer

**Why**: New deployments will use the updated contract template with the public `baseURI()` function.

---

## Using the Metadata Explorer Fix Component

### For Existing Collections:

1. Go to **Profile → Your Collections**
2. Select **"Upload Metadata"** tab
3. Find the orange **"Gravity Explorer Fix"** card
4. **Enter** your IPFS URL or CID
5. Click **"Convert"** to preview HTTP gateway URL
6. Click **"Set BaseURI for Explorer"**
7. **Confirm** transaction in wallet
8. **Wait** 2-5 minutes for explorer to update
9. ✅ Metadata now displays on Gravity Explorer!

### What It Does:

- Converts `ipfs://QmXXX...` → `https://ipfs.io/ipfs/QmXXX.../`
- Converts `QmXXX...` → `https://ipfs.io/ipfs/QmXXX.../`
- Converts Pinata URLs → Public IPFS gateway URLs
- Calls `setBaseURI()` with the HTTP gateway URL
- Gravity Explorer can now fetch metadata via HTTP

---

## Verification Checklist

### For New Contracts (After Factory Upgrade):

- [ ] Contract has public `baseURI()` function
- [ ] `baseURI()` returns non-empty string (e.g., `ipfs://CID/`)
- [ ] `tokenURI(0)` returns full metadata URL (e.g., `ipfs://CID/0.json`)
- [ ] Opening `tokenURI(0)` URL in browser loads JSON file
- [ ] JSON has proper format with `name`, `image`, `description`, `attributes`
- [ ] Image URL in JSON is publicly accessible
- [ ] Gravity Explorer shows NFT metadata ✅
- [ ] Lumio Marketplace shows NFT metadata ✅

### For Existing Contracts (Using Workaround):

- [ ] Used MetadataExplorerFix component to set HTTP gateway URL
- [ ] Transaction confirmed successfully
- [ ] Waited 2-5 minutes for explorer cache refresh
- [ ] `tokenURI(0)` now returns `https://ipfs.io/ipfs/CID/0.json`
- [ ] Gravity Explorer shows NFT metadata ✅

---

## Image URL Format

Make sure your image URLs in the JSON metadata are accessible:

**✅ Recommended formats**:
```json
{
  "image": "ipfs://QmXXX.../0.png"
}
```
or
```json
{
  "image": "https://ipfs.io/ipfs/QmXXX.../0.png"
}
```

**⚠️ May have issues**:
```json
{
  "image": "https://your-pinata-gateway.mypinata.cloud/ipfs/QmXXX.../0.png"
}
```
*Reason*: Private Pinata gateways might have CORS restrictions that block Gravity Explorer.

---

## Summary

✅ **Fixed**: Added public `baseURI()` function to contract template
✅ **Updated**: ABI configuration includes new function
✅ **Created**: MetadataExplorerFix workaround component for existing contracts
✅ **Result**: Existing collections can use workaround, new collections (after factory upgrade) will work natively
⚠️ **Note**: Factory needs to be re-deployed for new collections to benefit from the fix

---

**Last Updated**: October 31, 2025  
**Status**: ✅ Fix Applied - Workaround Available for Existing Contracts
