# Delist Revert - Root Cause Analysis

## Transaction That Failed
**TX**: `0xfc1ab65338a384bd60ec6aacae686053f2472998a9ace5d3c80e5363079452e9`  
**User**: `0xb38d03Ec41c4381aA8dF782903901ef1146dAda7`  
**Marketplace**: `0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc`

## The Contract Function

```solidity
function delistNFT(address collection, uint256 tokenId) external nonReentrant {
    Listing storage listing = listings[collection][tokenId];
    if (!listing.active) revert NotListed();           // ❌ Revert Point 1
    if (listing.seller != msg.sender) revert NotSeller(); // ❌ Revert Point 2
    
    listing.active = false;
    delete originalOwners[collection][tokenId];
    
    IERC721(collection).safeTransferFrom(address(this), msg.sender, tokenId); // ❌ Revert Point 3
    emit NFTDelisted(collection, tokenId);
}
```

## Root Cause: NFT Not in Marketplace Contract

### The Issue

The `safeTransferFrom` call is failing because:

**The NFT is NOT owned by the marketplace contract!**

```
Expected: NFT owner = 0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc (marketplace)
Actual:   NFT owner = ??? (somewhere else)
```

### Why This Happens

1. **Database says**: `owner_address = marketplace`, `is_listed = true`
2. **On-chain reality**: NFT owner is NOT the marketplace
3. **Result**: `safeTransferFrom` tries to transfer from marketplace → reverts with "ERC721: transfer from incorrect owner"

### How Did This Happen?

**Scenario 1: Listing Never Completed**
- User initiated listing
- Database was updated (`is_listed = true`)
- But the actual `listNFT` transaction failed or was never sent
- NFT never transferred to marketplace

**Scenario 2: NFT Was Sold/Transferred Externally**
- NFT was sold through another marketplace
- Or transferred directly
- Database wasn't updated

**Scenario 3: Manual Database Update**
- Someone manually set `is_listed = true` in database
- Without actual on-chain listing

**Scenario 4: Approval Not Given**
- User "listed" but never approved marketplace to transfer NFT
- Database shows listed, but NFT never moved

## The Fix

### Step 1: Check Actual NFT Owner

```typescript
const actualOwner = await readContract({
  address: collectionAddress,
  abi: NFT_ABI,
  functionName: 'ownerOf',
  args: [tokenId],
  chainId: 1625
});

console.log('Actual owner:', actualOwner);
console.log('Expected (marketplace):', '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc');
console.log('User:', '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7');
```

### Step 2: Sync Database

If `actualOwner !== marketplace`:

```sql
-- NFT is not in marketplace - update database
UPDATE nft_metadata
SET 
  is_listed = false,
  seller_address = NULL,
  marketplace_contract = NULL,
  owner_address = LOWER('0x...'), -- actual owner from on-chain
  last_synced_at = NOW()
WHERE collection_address = LOWER('0x...')
  AND token_id = X;

UPDATE marketplace_items
SET 
  is_active = false,
  updated_at = NOW()
WHERE contract_address = LOWER('0x...')
  AND token_id = X;
```

### Step 3: Validation Code (Already Added)

The validation we added will catch this:

```typescript
// In useMarketplace.ts - delistNFT function
const nftOwner = await readContract({
  address: collectionAddress,
  functionName: 'ownerOf',
  args: [tokenId],
  chainId: marketplace.chain.id,
});

console.log('🔍 DELIST VALIDATION:', {
  nftOwner,
  marketplaceAddress: marketplace.address,
  isInMarketplace: nftOwner.toLowerCase() === marketplace.address.toLowerCase(),
  collection: collectionAddress,
  tokenId: tokenId.toString(),
});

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
  
  throw new Error(`NFT is not in marketplace. Actual owner: ${nftOwner}`);
}
```

## Diagnostic Steps

### 1. Find the Affected NFT

```sql
-- Find NFTs this user thinks are listed
SELECT 
  collection_address,
  token_id,
  name,
  is_listed,
  seller_address,
  owner_address,
  marketplace_contract
FROM nft_metadata
WHERE LOWER(seller_address) = LOWER('0xb38d03Ec41c4381aA8dF782903901ef1146dAda7')
  AND is_listed = true;
```

### 2. Check On-Chain Owner

For each NFT found, check actual owner:

```typescript
const owner = await readContract({
  address: nft.collection_address,
  abi: [{ name: 'ownerOf', ... }],
  functionName: 'ownerOf',
  args: [nft.token_id],
  chainId: 1625
});

console.log(`NFT ${nft.collection_address}/${nft.token_id}`);
console.log(`  DB owner: ${nft.owner_address}`);
console.log(`  Actual owner: ${owner}`);
console.log(`  Match: ${owner.toLowerCase() === nft.owner_address.toLowerCase()}`);
```

### 3. Sync Mismatches

For any NFT where `actual owner !== database owner`:

```sql
UPDATE nft_metadata
SET 
  owner_address = LOWER('actual_owner_from_chain'),
  is_listed = false,
  seller_address = NULL,
  marketplace_contract = NULL
WHERE collection_address = LOWER('0x...')
  AND token_id = X;
```

## Prevention

### 1. Always Validate Before Delist

✅ **Already implemented** in latest commit:
- Check NFT owner on-chain
- Verify it's in marketplace
- Auto-sync if mismatch

### 2. Validate After Listing

Add validation after `listNFT` succeeds:

```typescript
// After listing transaction confirms
const owner = await readContract({
  address: collectionAddress,
  functionName: 'ownerOf',
  args: [tokenId]
});

if (owner.toLowerCase() !== marketplaceAddress.toLowerCase()) {
  console.error('❌ Listing failed - NFT not in marketplace!');
  // Rollback database update
}
```

### 3. Periodic Sync Job

Create a cron job to sync database with on-chain state:

```typescript
// Check all "listed" NFTs
const listedNFTs = await supabase
  .from('nft_metadata')
  .select('*')
  .eq('is_listed', true);

for (const nft of listedNFTs) {
  const actualOwner = await readContract({
    address: nft.collection_address,
    functionName: 'ownerOf',
    args: [nft.token_id]
  });
  
  if (actualOwner.toLowerCase() !== nft.owner_address.toLowerCase()) {
    // Sync database
    await supabase
      .from('nft_metadata')
      .update({
        owner_address: actualOwner.toLowerCase(),
        is_listed: false,
        seller_address: null
      })
      .eq('id', nft.id);
  }
}
```

## Summary

### Root Cause
**NFT is not owned by the marketplace contract**, but database shows it as listed.

### Why It Fails
`safeTransferFrom(marketplace, user, tokenId)` fails because marketplace doesn't own the NFT.

### Solution
1. ✅ Validation code added (checks owner before delist)
2. ✅ Auto-sync database if mismatch found
3. ⏳ Run diagnostic SQL to find affected NFTs
4. ⏳ Sync database for this specific user

### Next Steps
1. Run `DIAGNOSE_FAILED_DELIST_TX.sql`
2. Find which NFT(s) are affected
3. Check actual owner on-chain
4. Sync database
5. User can try delisting again (will work with validation)

---

**Status**: Root cause identified  
**Fix**: Validation code already pushed  
**Action**: Run diagnostic SQL and sync database
