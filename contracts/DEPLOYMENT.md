# NFT Collection Factory Deployment Guide

## Current Deployed Contract

**⚠️ IMPORTANT**: The contract at `0xf654Fdf75F0780F57eE03B6Ff34feE8CC83744B0` appears to be an older version.

## Quick Fix

You have 2 options:

### Option 1: Deploy New Factory (Recommended)

1. **Deploy the updated factory contract:**
   ```bash
   npx hardhat run scripts/deploy-collection-factory.ts --network gravity
   ```

2. **Update frontend with new address:**
   - Open `src/config/contracts.ts`
   - Replace the address in `NFT_COLLECTION_FACTORY_CONFIG`
   - Address will be shown in deployment output

### Option 2: Use Existing Contract Correctly

If the contract at `0xf654Fdf75F0780F57eE03B6Ff34feE8CC83744B0` is the correct one:

1. **Verify it has `createCollection` function** on Gravity Explorer
2. **Check if it requires exactly 1500 G** (1000 + 500)
3. **Test with a simple wallet interaction first**

## Contract Details

### NFTCollectionFactory.sol
- **Location**: `contracts/factory/LumioNFTFactory.sol`
- **Function**: `createCollection()`
- **Total Fee**: 1500 G (1000 deployment + 500 collection)
- **Treasury**: `0x4260AD9C250cba15D0A2279BC0A0Db4Ad20E03De`

### Parameters
```solidity
function createCollection(
    string memory _name,
    string memory _symbol,
    string memory baseURI_,
    uint96 _royaltyFee,        // in basis points (500 = 5%)
    address _royaltyReceiver,
    uint256 _mintPrice,
    uint256 _maxSupply
) external payable
```

## Troubleshooting

### Transaction Fails with "Awaiting Internal Transaction"

**Cause**: The deployed contract likely has a different function signature.

**Solution**: Deploy the new factory contract using Option 1 above.

### Insufficient Funds Error

**Cause**: Not enough G tokens in wallet for:
- 1500 G deployment fee
- Gas fees (~0.01 G typically)

**Solution**: Ensure wallet has at least **1510 G** before deploying.

### No Logs Emitted

**Cause**: Transaction reverted early, likely wrong function or parameters.

**Solution**: 
1. Check Gravity Explorer for the actual contract code
2. Compare function selectors
3. Deploy new factory if needed

## Contract Structure

```
contracts/
└── factory/
    └── LumioNFTFactory.sol  ✅ ACTIVE (use this)
```

All other old contract files have been removed.
