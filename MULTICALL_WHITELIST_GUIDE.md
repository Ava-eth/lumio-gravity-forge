# Bulk Whitelist Guide Using Multicall3

## How It Works

**Multicall3** is a universal contract that batches multiple function calls into a single transaction. It's already deployed on Gravity at: `0xcA11bde05977b3631167028862bE2a173976CA11`

### The Magic:
- ✅ **1 transaction** instead of 100+ separate transactions
- ✅ Works with **existing deployed collections** (no contract changes needed)
- ✅ Saves **90%+ on gas fees** compared to individual transactions
- ✅ All-or-nothing: if one fails, entire batch reverts (safety)

### How Multicall3 Works:
```
Your Wallet → Multicall3 Contract → Your Collection Contract
              (1 transaction)       (calls updateWhitelist 100 times)
```

Multicall3 loops through your encoded calls and executes them one by one in the SAME transaction.

## Step-by-Step Usage

### 1. Edit the Script
Open `scripts/multicall-whitelist.ts` and update:

```typescript
const COLLECTION_ADDRESS = "0xYourActualCollectionAddress";
const ADDRESSES_TO_WHITELIST = [
  "0x1234567890123456789012345678901234567890",
  "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd",
  // Add as many as you need
];
```

### 2. Run the Script
```bash
# Test on local fork first (recommended)
npx hardhat run scripts/multicall-whitelist.ts --network localhost

# Deploy to Gravity mainnet
PRIVATE_KEY="0x..." npx hardhat run scripts/multicall-whitelist.ts --network gravity
```

### 3. Verify
Check your collection to confirm addresses are whitelisted:
```bash
# Call the contract's whitelist mapping
cast call <COLLECTION_ADDRESS> "whitelist(address)(bool)" <ADDRESS> --rpc-url https://rpc.gravity.xyz
```

## Gas Comparison

| Method | Transactions | Approx Gas Cost (100 addresses) |
|--------|--------------|----------------------------------|
| Individual `updateWhitelist` calls | 100 | ~5,000,000 gas |
| **Multicall3** | **1** | **~600,000 gas** |
| **Savings** | **99 fewer txs** | **~88% cheaper** |

## Removing from Whitelist

To remove addresses instead of adding them, change line 40 in the script:

```typescript
// FROM:
callData: collectionInterface.encodeFunctionData("updateWhitelist", [address, true])

// TO:
callData: collectionInterface.encodeFunctionData("updateWhitelist", [address, false])
```

## Troubleshooting

**Error: "execution reverted"**
- One of the addresses might already be whitelisted (if you're adding)
- Or not whitelisted (if you're removing)
- Set `allowFailure: true` in the script to skip failed calls

**Error: "transaction too large"**
- You're trying to whitelist too many addresses at once
- Split into batches of 100-200 addresses per transaction

**Error: "insufficient funds"**
- Need more G in your wallet for gas
- Each batch costs ~0.001-0.002 G

## Advanced: CSV Import

Create a CSV file `whitelist.csv`:
```csv
address
0x1234567890123456789012345678901234567890
0xabcdefabcdefabcdefabcdefabcdefabcdefabcd
```

Then modify the script to read from CSV:
```typescript
import fs from 'fs';
const csv = fs.readFileSync('whitelist.csv', 'utf-8');
const ADDRESSES_TO_WHITELIST = csv.split('\n').slice(1).map(line => line.trim()).filter(Boolean);
```

## Why This Works Without Deploying New Contracts

- Multicall3 is **already deployed** on Gravity
- Your collection **already has** `updateWhitelist(address, bool)` function
- Multicall3 just **calls that function multiple times** in one transaction
- No contract upgrades or redeployments needed!
