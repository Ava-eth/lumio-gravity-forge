# Verified Badge Logic for Collections

## Overview
The verified badge for NFT collections requires **BOTH** conditions to be true. Neither condition alone is sufficient.

## Badge Display Requirements

### ✅ Show Badge When BOTH Are True:
1. **Creator is Verified** (`users.is_verified_creator = true`)
   - The collection owner/deployer is a verified creator on the platform
   - Verified through admin panel or verification process

2. **Collection is Verified On-Chain** (`OPEN_MARKET.verifiedCollections[address] = true`)
   - Admin has verified the collection on the Open Marketplace smart contract
   - Callable only by contract admin via `verifyCollection(address)` function

### ❌ Do NOT Show Badge When:
- Creator is verified BUT collection is not verified on-chain
- Collection is verified on-chain BUT creator is not verified
- Neither condition is met

## Implementation

### Database Schema
```sql
-- users table
users.is_verified_creator BOOLEAN  -- Creator verification status

-- user_contracts table  
user_contracts.is_verified BOOLEAN -- Synced with creator status (for internal tracking)
user_contracts.user_id UUID        -- Foreign key to users

-- Migration syncs user_contracts.is_verified with users.is_verified_creator
```

### Frontend Logic
Location: `src/hooks/useBlockchainCollectionStats.ts`

```typescript
// 1. Fetch contract with creator info
const { data: contracts } = await supabase
  .from("user_contracts")
  .select(`
    contract_address,
    users!inner (
      is_verified_creator
    )
  `);

// 2. Check on-chain verification
const onchainVerified = await publicClient.readContract({
  address: OPEN_MARKET_CONFIG.address,
  abi: OPEN_MARKET_CONFIG.abi,
  functionName: "verifiedCollections",
  args: [collectionAddress],
});

// 3. Combine both checks
const shouldShowBadge = creatorVerified && onchainVerified;

// 4. Return in collection stats
return {
  ...stats,
  is_verified: shouldShowBadge,
};
```

### UI Display
Location: `src/components/sections/FeaturedCarousel.tsx`

```tsx
{collection.is_verified && (
  <img 
    src="https://imgur.com/2OGgRaf.png" 
    alt="Verified" 
    className="h-3 w-3" 
  />
)}
```

## Migration Applied
File: `supabase/migrations/20251206_sync_collection_verification.sql`

**What it does:**
1. Updates existing `user_contracts.is_verified` to match creator's verification status
2. Creates trigger to auto-sync when creator verification changes
3. Auto-sets verification on new contract deployment

**What it does NOT do:**
- Does NOT automatically show verified badge
- Frontend still must check on-chain verification
- This is internal tracking only

## Smart Contract
Location: `contracts/TheOpenMarket.sol`

```solidity
// Mapping of verified collections (admin only)
mapping(address => bool) public verifiedCollections;

// Admin function to verify a collection
function verifyCollection(address collection) external onlyOwner {
    verifiedCollections[collection] = true;
    emit CollectionVerified(collection);
}
```

## Admin Workflow

### To Verify a Collection:
1. **Verify the Creator First**
   - Go to Admin Panel → Creator Verification
   - Review and approve creator verification request
   - This sets `users.is_verified_creator = true`
   - Migration automatically syncs to `user_contracts.is_verified = true`

2. **Verify the Collection On-Chain**
   - Go to Admin Panel → Collection Verification
   - Review collection verification request
   - Call `OPEN_MARKET.verifyCollection(address)` via admin panel
   - This sets on-chain mapping `verifiedCollections[address] = true`

3. **Badge Appears Automatically**
   - Frontend checks both conditions
   - If BOTH are true, verified badge displays
   - No additional manual steps needed

## Testing

### Test Case 1: Verified Creator, Unverified Collection
```
Creator: is_verified_creator = true
Collection: verifiedCollections[address] = false
Result: ❌ No badge
```

### Test Case 2: Unverified Creator, Verified Collection
```
Creator: is_verified_creator = false
Collection: verifiedCollections[address] = true
Result: ❌ No badge
```

### Test Case 3: Both Verified
```
Creator: is_verified_creator = true
Collection: verifiedCollections[address] = true
Result: ✅ Badge displays
```

### Test Case 4: Neither Verified
```
Creator: is_verified_creator = false
Collection: verifiedCollections[address] = false
Result: ❌ No badge
```

## Example: Verified Creator "Lumio"

Currently:
- Creator "Lumio" → `is_verified_creator = true` ✅
- Collection address: `0x4fa716c2bf5eb2ed2464f5cde11cee9ebf77f694`
- On-chain status: Need to check `verifiedCollections` mapping

To show badge:
```bash
# Check on-chain verification
cast call $OPEN_MARKET "verifiedCollections(address)" $COLLECTION_ADDRESS --rpc-url https://rpc.gravity.xyz

# If false, admin must verify:
# 1. Go to Admin Panel → Collection Verification
# 2. Approve and verify collection on-chain
# 3. Badge will appear automatically
```

## Troubleshooting

### Badge not showing for verified creator?
1. Check creator verification: `SELECT is_verified_creator FROM users WHERE wallet_address = '0x...'`
2. Check on-chain verification: Call `verifiedCollections(address)` on Open Marketplace contract
3. If creator verified but collection not verified on-chain → Admin must verify collection
4. If collection verified but creator not verified → Admin must verify creator first

### Badge showing incorrectly?
1. Check frontend console logs for verification checks
2. Verify database sync: `SELECT is_verified FROM user_contracts WHERE contract_address = '0x...'`
3. Check RPC call results in browser DevTools network tab

## Files Modified
- ✅ `src/hooks/useBlockchainCollectionStats.ts` - Added dual verification check
- ✅ `supabase/migrations/20251206_sync_collection_verification.sql` - Database sync
- ✅ `src/components/sections/FeaturedCarousel.tsx` - UI already correct

## Migration Application
```bash
# Option 1: Supabase Dashboard
# 1. Go to Supabase Dashboard → SQL Editor
# 2. Paste migration SQL
# 3. Execute

# Option 2: Supabase CLI
supabase db push
```
