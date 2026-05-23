# Monad Delist Investigation

## The Contract Function

```solidity
function delistNFT(address collection, uint256 tokenId) external nonReentrant {
    Listing storage listing = listings[collection][tokenId];
    if (!listing.active) revert NotListed();           // ❌ Check 1
    if (listing.seller != msg.sender) revert NotSeller(); // ❌ Check 2
    
    listing.active = false;
    delete originalOwners[collection][tokenId];
    
    IERC721(collection).safeTransferFrom(address(this), msg.sender, tokenId); // ❌ Check 3
    emit NFTDelisted(collection, tokenId);
}
```

## Three Possible Failure Points

### 1. `NotListed` Error
**Cause**: `listing.active = false` in the contract

**Why this happens**:
- NFT was never actually listed (transaction failed but database was updated)
- NFT was already delisted but database wasn't synced
- Listing expired or was cancelled

**How to check**:
```javascript
// Call marketplace contract on Monad
const listing = await readContract({
  address: '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc',
  functionName: 'listings',
  args: [collectionAddress, tokenId],
  chainId: 143
});

console.log('listing.active:', listing[4]); // Should be true
```

### 2. `NotSeller` Error
**Cause**: `listing.seller != msg.sender`

**Why this happens**:
- User is not the original lister
- Seller address in contract doesn't match the wallet trying to delist

**How to check**:
```javascript
const listing = await readContract({
  address: '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc',
  functionName: 'listings',
  args: [collectionAddress, tokenId],
  chainId: 143
});

console.log('listing.seller:', listing[2]); // Should match user's wallet
console.log('user wallet:', userAddress);
```

### 3. `ERC721: transfer from incorrect owner` Error
**Cause**: NFT is NOT owned by marketplace contract

**Why this happens**:
- NFT was never transferred to marketplace during listing
- NFT was transferred out of marketplace externally
- Approval was given but transfer never happened

**How to check**:
```javascript
const actualOwner = await readContract({
  address: collectionAddress,
  functionName: 'ownerOf',
  args: [tokenId],
  chainId: 143
});

console.log('actualOwner:', actualOwner);
console.log('marketplace:', '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc');
console.log('match:', actualOwner.toLowerCase() === '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc'.toLowerCase());
```

## Database vs On-Chain State

### What Database Should Show (for listed NFT)
```sql
SELECT 
  collection_address,
  token_id,
  name,
  is_listed,              -- Should be TRUE
  owner_address,          -- Should be marketplace: 0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc
  seller_address,         -- Should be original owner (the lister)
  marketplace_contract,   -- Should be: 0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc
  price
FROM nft_metadata
WHERE chain_id = 143
  AND is_listed = true;
```

### What Contract Should Show (for listed NFT)
```javascript
// 1. NFT owner should be marketplace
const owner = await nftContract.ownerOf(tokenId);
// owner === '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc'

// 2. Listing should be active
const listing = await marketplace.listings(collection, tokenId);
// listing.active === true
// listing.seller === original owner address
// listing.price === listing price
```

## Why Monad Might Be Different from Gravity

### Possible Reasons:

1. **Different Listing Flow**
   - Maybe Monad listings are created differently
   - Maybe approval-only listings (no transfer) on Monad?

2. **Database Sync Issue**
   - Monad database updates might not be syncing correctly
   - Listing transactions might be failing silently

3. **Contract State Mismatch**
   - Monad marketplace contract might have different state than expected
   - Maybe listings were cleared/reset at some point?

4. **Transaction Confirmation Timing**
   - Monad might have different block times
   - Database might be updated before transaction confirms

## Investigation Steps

### Step 1: Check Database State
```sql
-- Get all Monad "listed" NFTs
SELECT 
  collection_address,
  token_id,
  name,
  owner_address,
  seller_address,
  is_listed,
  price,
  marketplace_contract
FROM nft_metadata
WHERE chain_id = 143
  AND is_listed = true;
```

### Step 2: For Each Listed NFT, Check On-Chain

You need to manually check on Monad blockchain:

1. **Check NFT owner**:
   - Go to Monad explorer
   - Look up the NFT contract
   - Call `ownerOf(tokenId)`
   - Should return marketplace address: `0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc`

2. **Check marketplace listing**:
   - Go to Monad explorer
   - Look up marketplace contract: `0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc`
   - Call `listings(collectionAddress, tokenId)`
   - Should return: `active = true`, `seller = original owner`

### Step 3: Compare Results

| NFT | DB: is_listed | DB: owner | On-Chain: owner | On-Chain: listing.active | Issue? |
|-----|---------------|-----------|-----------------|--------------------------|--------|
| #1  | true          | marketplace | marketplace    | true                     | ✅ OK  |
| #2  | true          | marketplace | user wallet    | false                    | ❌ BAD |
| #3  | true          | marketplace | marketplace    | false                    | ❌ BAD |

## The Fix (Already Applied)

The validation code in `useMarketplace.ts` now checks on-chain state before attempting delist:

```typescript
// Check if NFT is actually in marketplace contract
const nftOwner = await readContract({
  address: collectionAddress,
  functionName: 'ownerOf',
  args: [tokenId],
  chainId: marketplace.chain.id,
});

if (nftOwner.toLowerCase() !== marketplace.address.toLowerCase()) {
  // Auto-sync database
  await supabase.from('nft_metadata').update({ 
    is_listed: false,
    seller_address: null,
    marketplace_contract: null,
    owner_address: nftOwner.toLowerCase(),
  });
  
  throw new Error('NFT is not listed on the marketplace. Database has been synced.');
}
```

This prevents the delist transaction from being sent if the NFT is not actually in the marketplace.

## Next Steps

1. **Run the database query** to see which Monad NFTs are marked as listed
2. **Manually check 1-2 NFTs on-chain** using Monad explorer
3. **Compare database vs on-chain state**
4. **Identify the pattern** - are ALL Monad listings wrong, or just some?
5. **Determine root cause** - why is Monad different from Gravity?

## Questions to Answer

1. Are there ANY Monad NFTs actually listed on-chain?
2. If yes, does the database match the on-chain state?
3. If no, why are there no listings? Were they never created?
4. Is the Monad marketplace contract the same as Gravity?
5. Are there any Monad-specific listing issues in the frontend code?

---

**TL;DR**: We need to check if Monad NFTs marked as "listed" in the database are actually listed on-chain in the marketplace contract. The validation code will prevent failed delists, but we need to understand WHY Monad state is different from Gravity.
