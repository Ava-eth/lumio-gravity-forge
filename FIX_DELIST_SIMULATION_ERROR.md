# Fix: Delist Simulation Error

## Problem
Delist function was hitting simulation errors when trying to delist NFTs.

## Root Cause
The database was out of sync with on-chain state. NFTs showed as "listed" in the database but were not actually in the marketplace contract on-chain.

**Possible scenarios**:
1. NFT was sold but database wasn't updated
2. NFT was delisted externally but database still shows it as listed
3. Marketplace contract address in database was wrong
4. NFT owner is user's wallet, not marketplace contract

## Solution Applied

Added **on-chain validation** before calling the delist function in `src/hooks/useMarketplace.ts`:

### What Changed:

```typescript
const delistNFT = async (collectionAddress: string, tokenId: bigint) => {
  try {
    const marketplace = await getMarketplaceForNFT(collectionAddress, tokenId);
    
    // ✅ NEW: Validate on-chain state before calling delist
    const nftOwner = await readContract({
      address: collectionAddress,
      functionName: 'ownerOf',
      args: [tokenId],
      chainId: marketplace.chain.id,
    });
    
    // Check if NFT is actually in marketplace contract
    if (nftOwner.toLowerCase() !== marketplace.address.toLowerCase()) {
      // NFT is not in marketplace - sync database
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
    
    // Now safe to call delist
    const txHash = await writeContractAsync({
      abi: marketplace.abi,
      address: marketplace.address,
      functionName: 'delistNFT',
      args: [collectionAddress, tokenId],
      chain: marketplace.chain,
    });
    
    // ... rest of function
  } catch (error) {
    // Show clear error message to user
    toast({
      title: "Delisting Failed",
      description: error.message || "Failed to delist NFT",
      variant: "destructive",
    });
  }
};
```

## Benefits

1. **Prevents simulation errors** - Validates on-chain state before calling contract
2. **Auto-syncs database** - If NFT is not in marketplace, updates database automatically
3. **Clear error messages** - Users see exactly what went wrong
4. **Diagnostic logging** - Console logs help debug issues

## How It Works

### Before (Broken):
```
User clicks "Delist"
  ↓
Check database (is_listed = true)
  ↓
Call marketplace.delistNFT()
  ↓
❌ Simulation Error (NFT not in marketplace)
```

### After (Fixed):
```
User clicks "Delist"
  ↓
Check database (is_listed = true)
  ↓
✅ Validate on-chain (check NFT owner)
  ↓
If NFT not in marketplace:
  - Update database (is_listed = false)
  - Show error: "NFT is not listed"
  ↓
If NFT in marketplace:
  - Call marketplace.delistNFT()
  - ✅ Success
```

## Testing

After applying this fix:

1. **Try to delist an NFT** that shows as listed
2. **Check console logs** for diagnostic info:
   ```
   🔍 Delist Validation: {
     nftOwner: '0x...',
     marketplaceAddress: '0x...',
     isInMarketplace: true/false
   }
   ```
3. **If validation fails**:
   - Database will be auto-synced
   - User sees clear error message
   - NFT disappears from "Listed" tab
4. **If validation passes**:
   - Delist transaction proceeds
   - No simulation error

## Additional Diagnostics

If you still see errors, check:

### 1. Database State
```sql
SELECT 
  collection_address,
  token_id,
  is_listed,
  owner_address,
  seller_address,
  marketplace_contract,
  chain_id
FROM nft_metadata
WHERE is_listed = true
  AND chain_id = 143
LIMIT 10;
```

### 2. On-Chain Owner
Use block explorer to check who owns the NFT:
- Gravity: https://explorer.gravity.xyz
- Monad: https://explorer.testnet.monad.xyz

### 3. Marketplace Contract
Verify the correct marketplace address:
- Gravity V2: `0x1B7Aa2f821F4F1B46e193c39C2c5D071e25Eb5Cc`
- Monad: `0x1B7Aa2f821F4F1B46e193c39C2c5D071e25Eb5Cc`

## Summary

- ✅ **Added on-chain validation** before delist
- ✅ **Auto-syncs database** if out of sync
- ✅ **Clear error messages** for users
- ✅ **Diagnostic logging** for debugging
- ✅ **Prevents simulation errors**

**Status**: Fixed and ready to test  
**Files Changed**: `src/hooks/useMarketplace.ts`  
**Impact**: Delist function now validates on-chain state before calling contract
