// Production contract deployment instructions for Gravity Chain

# Deploy TestNFT Contract

## Prerequisites
- Hardhat environment set up
- Gravity Chain RPC configured
- Wallet with G tokens for deployment

## Deployment Command
```bash
npx hardhat run scripts/deploy.ts --network gravity
```

## Example Deployment Parameters
```solidity
// Constructor parameters for TestNFT
TestNFT(
  "Lumio Collection",           // name
  "LUMIO",                     // symbol  
  10000,                       // maxSupply
  parseEther("30"),            // mintPrice (30G tokens)
  "0xYourAddress",             // royaltyRecipient
  500                          // royaltyFee (5%)
)
```

## After Deployment
1. Copy the deployed contract address
2. Update `src/config/contracts.ts`:
   ```typescript
   address: "0xYourDeployedContractAddress"
   ```
3. Verify contract on Gravity Explorer (optional)

## Current Configuration
- **Network**: Gravity Chain (chainId: 1625)
- **Native Currency**: G Token
- **Mint Price**: 30G tokens per NFT
- **Collection Mint**: 90G tokens
- **Max Supply**: 10,000 NFTs
- **File Size Limit**: 5MB per NFT

## Test Configuration
For testing purposes, a placeholder address is configured:
`0x1234567890123456789012345678901234567890`

Replace this with your actual deployed contract address for production use.