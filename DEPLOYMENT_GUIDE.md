# NFT Collection Factory - Deployment Guide

## Prerequisites

1. **Node.js & NPM** installed
2. **Hardhat** configured (already done)
3. **Private Key** with G tokens
4. **Minimum Balance**: 100 G (for deployment + gas)

## Step-by-Step Deployment

### 1. Setup Environment

Create a `.env` file in the project root:

```env
PRIVATE_KEY=your_private_key_here_without_0x_prefix
```

**⚠️ IMPORTANT**: Never commit your `.env` file!

### 2. Install Dependencies

```bash
npm install
# or
bun install
```

### 3. Deploy the Factory

```bash
npx hardhat run scripts/deploy-collection-factory.ts --network gravity
```

Expected output:
```
========================================
NFT Collection Factory Deployment
========================================

Deploying with account: 0x...
Account balance: 150.5 G

Deploying NFTCollectionFactory...
Waiting for deployment transaction...

========================================
✅ DEPLOYMENT SUCCESSFUL!
========================================

Contract Address: 0x...
Transaction Hash: 0x...
```

### 4. Update Frontend Configuration

Open `src/config/contracts.ts` and update:

```typescript
export const NFT_COLLECTION_FACTORY_CONFIG = {
  address: "0xYOUR_NEW_FACTORY_ADDRESS_HERE", // ← Update this
  abi: [ /* ... keep existing ABI ... */ ]
}
```

### 5. Test the Deployment

1. Go to your app
2. Connect your wallet (ensure Gravity network)
3. Navigate to Create section
4. Try creating a test collection
5. Check transaction on Gravity Explorer

## Factory Configuration

### Fees
- **Deployment Fee**: 1000 G (one-time)
- **Collection Fee**: 500 G (per collection)
- **Total Cost**: 1500 G + gas
- **Platform Mint Fee**: 50 G (per NFT minted)

### Treasury
- **Address**: `0x4260AD9C250cba15D0A2279BC0A0Db4Ad20E03De`
- All fees go here automatically

## Troubleshooting

### "Insufficient deployment fee"
**Solution**: Ensure you're sending at least 1500 G with the transaction.

### "Deploy failed: Invalid name"
**Solution**: Check that collection name is 1-50 characters.

### "Deploy failed: Invalid symbol"
**Solution**: Check that symbol is 1-10 characters.

### "Deploy failed: Invalid supply"
**Solution**: Max supply must be between 1 and 1,000,000.

### "Royalty > 100%"
**Solution**: Royalty fee must be ≤ 10000 basis points (100%).

### Transaction reverts silently
**Solution**: 
1. Check gas limit (should be ~5M)
2. Verify you have enough G for 1500 + gas
3. Check all parameters are valid

## Verify Contract (Optional)

After deployment, verify on Gravity Explorer:

```bash
npx hardhat verify --network gravity YOUR_FACTORY_ADDRESS
```

## Contract Details

### Main Contract: NFTCollectionFactory
- **Function**: `createCollection()`
- **Deploys**: Individual NFTCollection contracts
- **Owner**: Deployer address (can update fees)

### Deployed NFTCollection
- **Standard**: ERC721 + ERC2981 (Royalties)
- **Features**: 
  - Configurable mint price
  - Max supply cap
  - Whitelist support
  - Owner mint (free)
  - Platform mint fees

## Post-Deployment

### Update Config
✅ Update `src/config/contracts.ts` with new address

### Save Info
✅ Deployment info automatically saved to `deployments/factory-latest.json`

### Test
✅ Create test collection via UI

### Monitor
✅ Check Gravity Explorer for transactions

## Support

If deployment fails:
1. Check console output for specific error
2. Verify all prerequisites
3. Ensure sufficient G balance
4. Check Gravity network is accessible

## Files Structure

```
contracts/
└── factory/
    └── LumioNFTFactory.sol  ← Main factory contract

scripts/
└── deploy-collection-factory.ts  ← Deployment script

deployments/
└── factory-latest.json  ← Auto-generated deployment info
```
