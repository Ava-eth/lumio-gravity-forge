# Collection Withdrawal Feature Guide

## Overview
Collection owners can now withdraw accumulated minting fees from their NFT collection contracts. When users mint NFTs, they pay a mint price plus platform fee. The platform fee goes to the factory contract, while the mint price accumulates in the collection contract for the owner to withdraw.

## Implementation

### Smart Contract Changes

**File:** `supabase/functions/deploy-nft-contract/index.ts`

Added two new functions to the NFT collection contract:

```solidity
// Get the contract's current balance
function getBalance() public view returns (uint256) {
    return address(this).balance;
}

// Withdraw all funds to the owner (owner-only)
function withdraw() public onlyOwner {
    uint256 balance = address(this).balance;
    require(balance > 0, "No funds to withdraw");
    
    payable(owner()).transfer(balance);
    emit Withdrawn(owner(), balance);
}
```

### Frontend Components

**1. CollectionWithdrawal Component**
- **File:** `src/components/contract/CollectionWithdrawal.tsx`
- **Purpose:** UI for withdrawing funds from collection contracts
- **Features:**
  - Real-time balance display (refetches every 10 seconds)
  - Owner validation (only visible to contract owner)
  - Withdraw button with loading states
  - Error handling for insufficient balance and rejected transactions
  - Success notifications with amount withdrawn
  - Info section explaining revenue sources

**2. Integration in ContractManagement**
- **File:** `src/components/profile/ContractManagement.tsx`
- **Added:** New "Funds" tab in contract management interface
- **Display:** Grid layout showing withdrawal cards for all owned collections
- **Location:** Fourth tab after List, Upload, and Whitelist

### ABI Updates

**File:** `src/config/contracts.ts`

Added `getBalance()` function to `NFT_COLLECTION_ABI`:
```typescript
{
  "inputs": [],
  "name": "getBalance",
  "outputs": [{"internalType": "uint256", "name": "", "type": "uint256"}],
  "stateMutability": "view",
  "type": "function"
}
```

Note: `withdraw()` function was already present in the ABI.

## User Flow

1. **Navigate to Profile**
   - Go to your profile page
   - Select "Deployed Contracts" tab

2. **Access Funds Tab**
   - Click on the "Funds" tab (fourth tab with wallet icon)
   - View all your collections with their current balances

3. **Check Balance**
   - Each collection card shows:
     - Collection name
     - Current balance in G
     - Last updated timestamp

4. **Withdraw Funds**
   - Click "Withdraw Funds" button
   - Confirm transaction in wallet
   - Wait for transaction confirmation
   - Funds will be transferred to your wallet

## Technical Details

### Balance Sources
Funds accumulate from:
- NFT minting fees (mintPrice × quantity)
- Any direct transfers to the contract

### Security
- **Owner-only:** Only the contract owner can withdraw
- **Balance check:** Prevents withdrawal when balance is 0
- **Transaction safety:** Uses Solidity's `transfer()` for secure fund movement
- **Event emission:** `Withdrawn` event logs all withdrawals

### Real-time Updates
- Balance refetches every 10 seconds
- Manual refresh on withdrawal success
- Optimistic UI updates during transaction

### Error Handling
- User rejection: "Transaction cancelled" message
- Insufficient balance: Button disabled when balance is 0
- Network errors: Generic error with details
- Non-owner access: Component hidden

## Testing Checklist

- [ ] Deploy a new collection
- [ ] Mint NFTs with mint price > 0
- [ ] Verify balance shows in Funds tab
- [ ] Withdraw funds as owner
- [ ] Confirm funds received in wallet
- [ ] Check balance updates to 0
- [ ] Test with wallet that doesn't own collection (should not see component)
- [ ] Test withdrawal with 0 balance (button should be disabled)
- [ ] Test transaction rejection (should show cancellation message)

## Future Enhancements

Potential improvements:
- Withdrawal history/logs
- Partial withdrawal option
- Automatic withdrawal threshold
- Multi-signature withdrawal for shared collections
- Gas estimation before withdrawal
- Batch withdrawal for multiple collections

## Technical Notes

### Minting Flow
1. User calls `mint(quantity)` with value = (mintPrice + NFT_FEE) × quantity
2. Contract sends `NFT_FEE × quantity` to factory
3. Remaining balance stays in collection contract
4. Owner can withdraw accumulated balance anytime

### Contract Balance
- Balance includes all received funds minus platform fees
- Platform fees are automatically sent to factory during minting
- Owner revenue accumulates without auto-transfer for better control

### Gas Optimization
- `getBalance()` is a view function (no gas cost)
- `withdraw()` uses `transfer()` for fixed gas cost
- Balance checks prevent unnecessary transactions

## Related Files

- Smart Contract: `supabase/functions/deploy-nft-contract/index.ts`
- UI Component: `src/components/contract/CollectionWithdrawal.tsx`
- Management Interface: `src/components/profile/ContractManagement.tsx`
- Contract Config: `src/config/contracts.ts`
- Hooks: `hooks/useWallet.ts`, `hooks/use-toast.ts`

## Support

If you encounter issues:
1. Check wallet connection
2. Verify you're the contract owner
3. Confirm contract has balance > 0
4. Check network connection
5. Review transaction in block explorer
