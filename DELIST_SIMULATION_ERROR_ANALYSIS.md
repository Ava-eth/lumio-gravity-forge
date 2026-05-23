# Delist Simulation Error Analysis

## Problem
Delist function is hitting a simulation error when trying to delist NFTs.

## Investigation

### 1. Contract Function Signature ✅

**LumioMarketplaceV2.sol:**
```solidity
function delistNFT(address collection, uint256 tokenId) external nonReentrant {
    Listing storage listing = listings[collection][tokenId];
    if (!listing.active) revert NotListed();
    if (listing.seller != msg.sender) revert NotSeller();
    
    // Transfer NFT back to seller
    IERC721(collection).transferFrom(address(this), msg.sender, tokenId);
    
    // Clear listing
    delete listings[collection][tokenId];
    
    emit NFTDelisted(collection, tokenId, msg.sender);
}
```

**Frontend Call:**
```typescript
await writeContractAsync({
  abi: marketplace.abi,
  address: marketplace.address,
  functionName: 'delistNFT',
  args: [collectionAddress as `0x${string}`, tokenId],
  chain: marketplace.chain,
  account: address,
});
```

✅ **Function signature is correct**: `delistNFT(address, uint256)`

### 2. Possible Causes of Simulation Error

#### A. **Wrong Marketplace Contract** ⚠️

The `getMarketplaceForNFT` function checks the database for `marketplace_contract`:

```typescript
const { data: nftData } = await supabase
  .from('nft_metadata')
  .select('marketplace_contract, chain_id')
  .eq('collection_address', collectionAddress.toLowerCase())
  .eq('token_id', Number(tokenId))
  .maybeSingle()
```

**Issue**: If `marketplace_contract` in the database is wrong or outdated, it will call the wrong contract.

**Check**:
```sql
SELECT 
  collection_address,
  token_id,
  marketplace_contract,
  chain_id,
  is_listed,
  seller_address
FROM nft_metadata
WHERE is_listed = true
  AND chain_id = 143;
```

#### B. **NFT Not Actually Listed** ⚠️

The contract reverts with `NotListed()` if `listing.active == false`.

**Possible scenarios**:
1. NFT was delisted but database wasn't updated
2. NFT was sold but database shows it as listed
3. Listing expired (if there's a time limit)

**Check**:
```typescript
// Read from contract directly
const listing = await readContract({
  address: marketplaceAddress,
  abi: MARKETPLACE_ABI,
  functionName: 'listings',
  args: [collectionAddress, tokenId]
});

console.log('On-chain listing:', listing);
```

#### C. **Wrong Seller** ⚠️

The contract reverts with `NotSeller()` if `listing.seller != msg.sender`.

**Possible scenarios**:
1. User is not the original seller
2. Seller address in database is wrong
3. User switched wallets

**Check**:
```sql
SELECT 
  collection_address,
  token_id,
  seller_address,
  owner_address
FROM nft_metadata
WHERE collection_address = '0x...'
  AND token_id = X;
```

#### D. **NFT Not in Marketplace Contract** ⚠️

The contract tries to transfer the NFT back:
```solidity
IERC721(collection).transferFrom(address(this), msg.sender, tokenId);
```

If the NFT is not owned by the marketplace contract, this will fail.

**Check**:
```typescript
// Check NFT owner on-chain
const owner = await readContract({
  address: collectionAddress,
  abi: NFT_ABI,
  functionName: 'ownerOf',
  args: [tokenId]
});

console.log('NFT owner:', owner);
console.log('Marketplace address:', marketplaceAddress);
console.log('Match:', owner.toLowerCase() === marketplaceAddress.toLowerCase());
```

#### E. **Wrong Chain** ⚠️

User might be on Gravity chain trying to delist a Monad NFT (or vice versa).

**Check**:
```typescript
console.log('User chain:', chain?.id);
console.log('NFT chain:', nftData?.chain_id);
console.log('Marketplace chain:', marketplace.chain.id);
```

### 3. Diagnostic Steps

#### Step 1: Check Database State

```sql
-- Check Monad listings
SELECT 
  nm.collection_address,
  nm.token_id,
  nm.is_listed,
  nm.seller_address,
  nm.owner_address,
  nm.marketplace_contract,
  nm.chain_id,
  mi.is_active as marketplace_items_active,
  mi.seller_wallet_address as marketplace_items_seller
FROM nft_metadata nm
LEFT JOIN marketplace_items mi
  ON nm.collection_address = mi.contract_address
  AND nm.token_id = mi.token_id
WHERE nm.chain_id = 143
  AND nm.is_listed = true
ORDER BY nm.updated_at DESC
LIMIT 10;
```

#### Step 2: Check On-Chain State

Add this to the delist function before calling the contract:

```typescript
const delistNFT = async (collectionAddress: string, tokenId: bigint) => {
  try {
    const marketplace = await getMarketplaceForNFT(collectionAddress, tokenId);
    
    // 🔍 DIAGNOSTIC: Check on-chain state
    const { readContract } = await import('wagmi/actions');
    const { config } = await import('@/config/wagmi');
    
    // Check NFT owner
    const nftOwner = await readContract(config, {
      address: collectionAddress as `0x${string}`,
      abi: [{
        inputs: [{ name: 'tokenId', type: 'uint256' }],
        name: 'ownerOf',
        outputs: [{ name: '', type: 'address' }],
        stateMutability: 'view',
        type: 'function'
      }],
      functionName: 'ownerOf',
      args: [tokenId],
      chainId: marketplace.chain.id,
    });
    
    // Check listing on marketplace
    const listing = await readContract(config, {
      address: marketplace.address,
      abi: marketplace.abi,
      functionName: 'listings',
      args: [collectionAddress, tokenId],
      chainId: marketplace.chain.id,
    });
    
    console.log('🔍 DELIST DIAGNOSTIC:', {
      collection: collectionAddress,
      tokenId: tokenId.toString(),
      nftOwner,
      marketplaceAddress: marketplace.address,
      nftInMarketplace: nftOwner.toLowerCase() === marketplace.address.toLowerCase(),
      listing,
      userAddress: address,
      chainId: marketplace.chain.id,
    });
    
    // Validate before calling
    if (nftOwner.toLowerCase() !== marketplace.address.toLowerCase()) {
      throw new Error(`NFT is not in marketplace contract. Owner: ${nftOwner}`);
    }
    
    if (!listing || !(listing as any).active) {
      throw new Error('Listing is not active on-chain');
    }
    
    if ((listing as any).seller?.toLowerCase() !== address?.toLowerCase()) {
      throw new Error(`You are not the seller. Seller: ${(listing as any).seller}`);
    }
    
    // Now call the contract
    const txHash = await writeContractAsync({
      abi: marketplace.abi,
      address: marketplace.address,
      functionName: 'delistNFT',
      args: [collectionAddress as `0x${string}`, tokenId],
      chain: marketplace.chain,
      account: address,
    });
    
    // ... rest of the function
  } catch (error: any) {
    console.error('❌ DELIST ERROR:', error);
    toast({
      title: "Delisting Failed",
      description: error.message || "Failed to delist NFT",
      variant: "destructive",
    });
  }
};
```

### 4. Common Issues & Fixes

#### Issue 1: Database Out of Sync

**Symptom**: Database shows `is_listed = true` but on-chain listing doesn't exist

**Fix**:
```sql
-- Sync database with on-chain state
UPDATE nft_metadata
SET 
  is_listed = false,
  seller_address = NULL,
  marketplace_contract = NULL,
  owner_address = (SELECT owner_address FROM ... ) -- Get from on-chain
WHERE collection_address = '0x...'
  AND token_id = X;
```

#### Issue 2: Wrong Marketplace Contract

**Symptom**: Calling V1 marketplace for a V2 listing (or vice versa)

**Fix**: Update database with correct marketplace address:
```sql
UPDATE nft_metadata
SET marketplace_contract = '0x...' -- Correct marketplace address
WHERE collection_address = '0x...'
  AND token_id = X;
```

#### Issue 3: NFT Not in Marketplace

**Symptom**: NFT owner is user's wallet, not marketplace contract

**Fix**: Either:
1. Update database to show not listed
2. Or user needs to re-list the NFT

### 5. Recommended Fix

Add validation before calling the contract:

```typescript
// In useMarketplace.ts, update delistNFT function:

const delistNFT = async (collectionAddress: string, tokenId: bigint) => {
  try {
    const userAddress = address;
    const marketplace = await getMarketplaceForNFT(collectionAddress, tokenId);
    
    // ✅ ADD: Validate on-chain state before calling
    const { readContract } = await import('wagmi/actions');
    const { config } = await import('@/config/wagmi');
    
    try {
      // Check if NFT is actually in marketplace
      const nftOwner = await readContract(config, {
        address: collectionAddress as `0x${string}`,
        abi: [{
          inputs: [{ name: 'tokenId', type: 'uint256' }],
          name: 'ownerOf',
          outputs: [{ name: '', type: 'address' }],
          stateMutability: 'view',
          type: 'function'
        }],
        functionName: 'ownerOf',
        args: [tokenId],
        chainId: marketplace.chain.id,
      });
      
      if (nftOwner.toLowerCase() !== marketplace.address.toLowerCase()) {
        // NFT is not in marketplace - sync database
        const { supabase } = await import('@/integrations/supabase/client');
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
        
        throw new Error('NFT is not listed on the marketplace. Database has been updated.');
      }
    } catch (validationError: any) {
      throw new Error(`Validation failed: ${validationError.message}`);
    }
    
    // Now safe to call delist
    const txHash = await writeContractAsync({
      abi: marketplace.abi,
      address: marketplace.address,
      functionName: 'delistNFT',
      args: [collectionAddress as `0x${string}`, tokenId],
      chain: marketplace.chain,
      account: address,
    });
    
    // ... rest of function
  } catch (error: any) {
    DEBUG && console.error('Delist error:', error);
    toast({
      title: "Delisting Failed",
      description: error.message || "Failed to delist NFT",
      variant: "destructive",
    });
  }
};
```

## Summary

**Most Likely Causes**:
1. ⚠️ **Database out of sync** - NFT shows as listed but isn't on-chain
2. ⚠️ **Wrong marketplace contract** - Calling V1 for V2 listing
3. ⚠️ **NFT not in marketplace** - Owner is user, not marketplace contract

**Recommended Actions**:
1. Add on-chain validation before calling delist
2. Sync database with on-chain state if mismatch found
3. Show clear error messages to user
4. Add diagnostic logging to identify the exact issue

**Next Steps**:
1. Add the diagnostic logging code
2. Try to delist an NFT
3. Check console logs to see exact error
4. Apply appropriate fix based on the error
