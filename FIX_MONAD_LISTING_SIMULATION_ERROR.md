# Fix: Monad Listing Simulation Error

## Problem

When trying to list Monad NFTs, users get a **simulation error**. This happens because:

1. The marketplace contract doesn't have approval to transfer the NFT
2. The current code uses `approve()` for single token approval
3. For Monad collections, we need to check if approval exists first

## Root Cause

**NFTProfile.tsx (line ~590):**
```typescript
await writeContractAsync({
  address: collectionAddress as `0x${string}`,
  abi: ERC721_APPROVE_ABI,
  functionName: "approve",  // ❌ Only approves single token
  args: [marketplaceAddress, tokenIdBigInt],
});
```

**Issues:**
- `approve()` only works if the marketplace isn't already approved
- If marketplace is already approved via `setApprovalForAll`, calling `approve()` can fail
- Monad marketplace: `0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc`

## Solution

We need to:
1. Check if marketplace is already approved via `isApprovedForAll`
2. If not approved, use `setApprovalForAll` instead of `approve`
3. Skip approval step if already approved

## Code Fix

### Step 1: Add approval check hook

Create `src/hooks/useNFTApproval.ts`:

```typescript
import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { NFT_COLLECTION_ABI } from '@/config/contracts';

export const useNFTApproval = (
  collectionAddress: `0x${string}` | undefined,
  ownerAddress: `0x${string}` | undefined,
  operatorAddress: `0x${string}` | undefined
) => {
  // Check if operator is approved for all tokens
  const { data: isApprovedForAll, refetch: refetchApproval } = useReadContract({
    address: collectionAddress,
    abi: NFT_COLLECTION_ABI,
    functionName: 'isApprovedForAll',
    args: ownerAddress && operatorAddress ? [ownerAddress, operatorAddress] : undefined,
    query: {
      enabled: !!collectionAddress && !!ownerAddress && !!operatorAddress,
    },
  });

  const { writeContractAsync, data: hash, isPending } = useWriteContract();
  const { isLoading: isConfirming } = useWaitForTransactionReceipt({ hash });

  const approveAll = async () => {
    if (!collectionAddress || !operatorAddress) {
      throw new Error('Missing collection or operator address');
    }

    return await writeContractAsync({
      address: collectionAddress,
      abi: NFT_COLLECTION_ABI,
      functionName: 'setApprovalForAll',
      args: [operatorAddress, true],
    });
  };

  return {
    isApprovedForAll: isApprovedForAll as boolean,
    approveAll,
    isPending: isPending || isConfirming,
    refetchApproval,
  };
};
```

### Step 2: Update NFTProfile.tsx

Replace the approval logic in `handleListNFT` function:

```typescript
// Add at top of file
import { useNFTApproval } from '@/hooks/useNFTApproval';

// Inside component
const marketplaceAddress = isLumioCollection 
  ? (collectionChainId === 143 ? MONAD_CONTRACTS.MARKETPLACE : MARKETPLACE_CONTRACT_ADDRESS)
  : (collectionChainId === 143 ? MONAD_CONTRACTS.OPEN_MARKET : activeOpenMarket.address);

const { isApprovedForAll, approveAll, refetchApproval } = useNFTApproval(
  collectionAddress as `0x${string}`,
  address as `0x${string}`,
  marketplaceAddress as `0x${string}`
);

// In handleListNFT function, replace approval step:
const handleListNFT = async () => {
  // ... validation code ...

  try {
    const price = parseEther(listingForm.price);
    const tokenIdBigInt = BigInt(tokenId);

    // Ensure wallet is on the collection's native chain
    if (walletChainId !== collectionChainId) {
      toast({
        title: `Switching to ${chainName}`,
        description: `This collection lives on ${chainName}. Switching networks...`,
      });
      await switchChainAsync({ chainId: collectionChainId });
    }

    // Step 1: Check and approve NFT if needed
    await refetchApproval(); // Refresh approval status
    
    if (!isApprovedForAll) {
      setApprovalStep('approving');
      toast({
        title: "Step 1/2: Approve NFT",
        description: `Approving ${chainName} marketplace to transfer your NFTs...`,
      });

      await approveAll();
      await new Promise(resolve => setTimeout(resolve, 3000));

      setApprovalStep('approved');
      toast({
        title: "Approval Confirmed",
        description: "Now listing your NFT on the marketplace...",
      });
    } else {
      toast({
        title: "Already Approved",
        description: "Marketplace already has approval. Proceeding to list...",
      });
    }

    // Step 2: List the NFT
    setApprovalStep('listing');
    
    // ... rest of listing code ...
  } catch (error: any) {
    // ... error handling ...
  }
};
```

### Step 3: Update profile-nft-card.tsx

Same fix for the profile NFT card component:

```typescript
// Add at top
import { useNFTApproval } from '@/hooks/useNFTApproval';

// Inside component
const marketplaceAddress = MARKETPLACE_CONTRACT_ADDRESS; // Or get from chain config

const { isApprovedForAll, approveAll, refetchApproval } = useNFTApproval(
  nft.contract_address as `0x${string}`,
  address as `0x${string}`,
  marketplaceAddress as `0x${string}`
);

// In handleListNFT, replace approval logic:
const handleListNFT = async () => {
  // ... validation ...

  try {
    // Check approval
    await refetchApproval();
    
    if (!isApprovedForAll) {
      setApprovalStep('approving');
      toast({
        title: "Approving NFT",
        description: "Approving marketplace to transfer your NFTs...",
      });

      await approveAll();
      await new Promise(resolve => setTimeout(resolve, 3000));

      setApprovalStep('approved');
    }

    // List NFT
    setApprovalStep('listing');
    await marketplace.listNFT(/* ... */);
    
    // ... rest of code ...
  } catch (error: any) {
    // ... error handling ...
  }
};
```

## Why This Fixes the Simulation Error

1. **Check First:** `isApprovedForAll` checks if marketplace already has approval
2. **Skip if Approved:** If already approved, skip the approval transaction
3. **Use setApprovalForAll:** Approves ALL tokens in the collection, not just one
4. **No Conflicts:** Avoids calling `approve()` when `setApprovalForAll` is already set

## Testing

1. **First Time Listing:**
   - User lists Monad NFT
   - Sees "Approving NFT" step
   - Approves marketplace
   - Lists successfully

2. **Second Time Listing:**
   - User lists another Monad NFT from same collection
   - Sees "Already Approved" message
   - Skips approval step
   - Lists immediately

3. **Simulation Error Gone:**
   - No more simulation errors
   - Listing works smoothly
   - Gas costs reduced (no redundant approvals)

## Alternative Quick Fix

If you don't want to create the hook, you can add a simple check in NFTProfile.tsx:

```typescript
// Before approval step
const publicClient = usePublicClient();

// In handleListNFT:
const isApproved = await publicClient.readContract({
  address: collectionAddress as `0x${string}`,
  abi: NFT_COLLECTION_ABI,
  functionName: 'isApprovedForAll',
  args: [address as `0x${string}`, marketplaceAddress as `0x${string}`],
});

if (!isApproved) {
  // Do approval
  setApprovalStep('approving');
  await writeContractAsync({
    address: collectionAddress as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'setApprovalForAll',
    args: [marketplaceAddress as `0x${string}`, true],
  });
  await new Promise(resolve => setTimeout(resolve, 3000));
}
```

## Deployment

1. Create `src/hooks/useNFTApproval.ts`
2. Update `src/pages/NFTProfile.tsx`
3. Update `src/components/ui/profile-nft-card.tsx`
4. Test listing flow
5. Commit and push

## Summary

**Before:**
- ❌ Always calls `approve()` for single token
- ❌ Fails if `setApprovalForAll` already set
- ❌ Simulation error on Monad listings

**After:**
- ✅ Checks `isApprovedForAll` first
- ✅ Uses `setApprovalForAll` for all tokens
- ✅ Skips approval if already approved
- ✅ No simulation errors
- ✅ Better UX (faster second listings)
