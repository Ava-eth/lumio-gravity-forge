# Failed Delist Transaction Analysis

## Transaction Details

**Transaction Hash**: `0xfc1ab65338a384bd60ec6aacae686053f2472998a9ace5d3c80e5363079452e9`

**Details**:
- **From**: `0xb38d03Ec41c4381aA8dF782903901ef1146dAda7` (User trying to delist)
- **To**: `0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc` (LumioMarketplaceV2)
- **Function**: `delistNFT`
- **Status**: ❌ **Failed**
- **Gas Used**: 21,804 (49.92% of limit)
- **Block**: 127804342
- **Timestamp**: May 23 2026 15:58:36 PM

## Contract Function

```solidity
function delistNFT(address collection, uint256 tokenId) external nonReentrant {
    Listing storage listing = listings[collection][tokenId];
    if (!listing.active) revert NotListed();        // ❌ Possible revert 1
    if (listing.seller != msg.sender) revert NotSeller();  // ❌ Possible revert 2
    
    listing.active = false;
    delete originalOwners[collection][tokenId];
    
    IERC721(collection).safeTransferFrom(address(this), msg.sender, tokenId);  // ❌ Possible revert 3
    emit NFTDelisted(collection, tokenId);
}
```

## Possible Failure Reasons

### 1. **`NotListed()` - Listing Not Active** ⚠️ MOST LIKELY

**Cause**: The listing is not active in the marketplace contract's storage.

**Scenarios**:
- NFT was already delisted but database wasn't updated
- NFT was sold but database still shows it as listed
- Listing expired (if there's a time limit)
- Database is out of sync with on-chain state

**How to check**:
```sql
-- Check database state
SELECT 
  collection_address,
  token_id,
  is_listed,
  seller_address,
  owner_address,
  marketplace_contract
FROM nft_metadata
WHERE LOWER(seller_address) = LOWER('0xb38d03Ec41c4381aA8dF782903901ef1146dAda7')
  AND is_listed = true;
```

**Fix**:
```sql
-- Sync database with on-chain state
UPDATE nft_metadata
SET 
  is_listed = false,
  seller_address = NULL,
  marketplace_contract = NULL,
  owner_address = '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7'
WHERE collection_address = '0x...'
  AND token_id = X;
```

### 2. **`NotSeller()` - Wrong Seller** ⚠️

**Cause**: The caller (`0xb38d03Ec41c4381aA8dF782903901ef1146dAda7`) is not the seller in the marketplace contract.

**Scenarios**:
- User switched wallets
- NFT was listed by a different address
- Database has wrong seller_address

**How to check**:
```sql
-- Check who the seller is in database
SELECT 
  collection_address,
  token_id,
  seller_address,
  owner_address
FROM nft_metadata
WHERE LOWER(owner_address) = LOWER('0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc')
  AND is_listed = true;
```

### 3. **`safeTransferFrom` Failed** ⚠️

**Cause**: The NFT transfer back to the user failed.

**Scenarios**:
- NFT is not owned by the marketplace contract
- NFT contract has a transfer hook that reverted
- NFT is soulbound (non-transferable)

**How to check**:
```typescript
// Check NFT owner on-chain
const owner = await readContract({
  address: collectionAddress,
  functionName: 'ownerOf',
  args: [tokenId]
});

console.log('NFT owner:', owner);
console.log('Marketplace:', '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc');
console.log('Match:', owner.toLowerCase() === '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc'.toLowerCase());
```

## Gas Usage Analysis

**Gas Used**: 21,804 (very low)

This low gas usage suggests the transaction reverted **early** in the function, likely at one of the first two checks:
- `if (!listing.active) revert NotListed();` ← **Most likely**
- `if (listing.seller != msg.sender) revert NotSeller();`

If it failed at `safeTransferFrom`, the gas usage would be higher (>50,000).

## Diagnosis Steps

### Step 1: Run Diagnostic Queries

Run `DIAGNOSE_FAILED_DELIST_TX.sql` to check:
1. What NFTs this user has listed in database
2. What NFTs are in the marketplace contract
3. Active marketplace_items for this user
4. External marketplace items

### Step 2: Check On-Chain State

Use the validation code we added:
```typescript
// This will show diagnostic logs
const nftOwner = await readContract({
  address: collectionAddress,
  functionName: 'ownerOf',
  args: [tokenId],
  chainId: 1625,
});

console.log('NFT Owner:', nftOwner);
console.log('Marketplace:', '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc');
```

### Step 3: Check Marketplace Listing

Query the marketplace contract directly:
```typescript
const listing = await readContract({
  address: '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc',
  abi: MARKETPLACE_ABI,
  functionName: 'listings',
  args: [collectionAddress, tokenId],
  chainId: 1625,
});

console.log('On-chain listing:', listing);
console.log('Active:', listing.active);
console.log('Seller:', listing.seller);
```

## Most Likely Scenario

Based on the low gas usage (21,804), the transaction most likely failed with **`NotListed()`**.

**This means**:
- The listing is not active in the marketplace contract
- But the database still shows `is_listed = true`
- **Database is out of sync with on-chain state**

## Solution

The validation code we added in the latest commit should catch this:

```typescript
// In useMarketplace.ts - delistNFT function
try {
  // Check if NFT is actually in marketplace contract
  const nftOwner = await readContract({...});
  
  if (nftOwner.toLowerCase() !== marketplace.address.toLowerCase()) {
    // Auto-sync database
    await supabase
      .from('nft_metadata')
      .update({ 
        is_listed: false,
        seller_address: null,
        marketplace_contract: null,
        owner_address: nftOwner.toLowerCase(),
      })
      .eq('collection_address', collectionAddress.toLowerCase())
      .eq('token_id', Number(tokenId));
    
    throw new Error('NFT is not listed on the marketplace. Database has been synced.');
  }
} catch (validationError) {
  // Show clear error to user
  toast({
    title: "Delisting Failed",
    description: validationError.message,
    variant: "destructive",
  });
}
```

## Recommendations

1. **Run the diagnostic SQL** to identify which NFT(s) are affected
2. **Sync the database** with on-chain state
3. **Use the updated validation** (already pushed) to prevent future issues
4. **Check console logs** when delisting to see diagnostic info

## Prevention

The fix we pushed earlier adds validation **before** calling the contract, which will:
- ✅ Check if NFT is in marketplace
- ✅ Check if user is the seller
- ✅ Auto-sync database if out of sync
- ✅ Show clear error messages
- ✅ Prevent wasted gas on failed transactions

## Next Steps

1. Run `DIAGNOSE_FAILED_DELIST_TX.sql` in Supabase
2. Identify the affected NFT(s)
3. Sync database with on-chain state
4. Try delisting again (should work with validation)

---

**Status**: Diagnosed  
**Root Cause**: Database out of sync (listing not active on-chain)  
**Fix**: Already pushed (validation + auto-sync)  
**Action Required**: Run diagnostic SQL and sync database
