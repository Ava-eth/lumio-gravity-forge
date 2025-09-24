# Lumio NFT Factory - Smart Contract Documentation

## Overview

The Lumio NFT Factory is a comprehensive system for deploying and managing NFT contracts on Gravity Chain. It consists of three main contracts:

### 1. LumioNFT.sol
The main NFT contract template that gets deployed for each collection.

**Features:**
- ERC721 compliant with URI storage
- Built-in royalty support (EIP-2981)
- Configurable mint price and max supply
- Batch minting capabilities
- Owner controls (pause/unpause minting)
- Automatic royalty distribution

**Key Functions:**
- `mint(address to, string memory tokenURI)` - Mint single NFT
- `batchMint(address to, uint256 amount, string memory baseURI)` - Mint multiple NFTs
- `setMintEnabled(bool enabled)` - Enable/disable minting
- `withdraw()` - Withdraw contract earnings to owner

### 2. LumioNFTFactory.sol
Factory contract that deploys new NFT contracts.

**Features:**
- Deploys standardized NFT contracts
- Tracks all deployed contracts
- Collects deployment fees
- Admin controls and moderation
- Pagination support for large datasets

**Key Functions:**
- `deployNFTContract(...)` - Deploy new NFT contract (costs 0.1G + gas)
- `getUserContracts(address user)` - Get contracts deployed by user
- `getContractInfo(address contract)` - Get contract details

### 3. FactoryDeployer.sol
Simple deployer contract that sets up the factory.

## Deployment Instructions

### Prerequisites
1. Hardhat environment configured for Gravity Chain
2. Wallet with sufficient G tokens for deployment
3. Node.js and dependencies installed

### Step 1: Deploy Factory
```bash
# Deploy the factory system
npx hardhat run scripts/deploy-factory.ts --network gravity
```

### Step 2: Update Frontend
After deployment, update your frontend with the factory address:

```typescript
// In src/components/contract/RealContractDeployment.tsx
const FACTORY_CONTRACT_ADDRESS = "0xYourFactoryAddressHere";
```

### Step 3: Test Deployment
1. Connect wallet with G tokens
2. Navigate to Profile → My Contracts → Deploy Contract
3. Fill in contract details
4. Confirm transaction (pays 0.1G + gas fees)
5. Wait for confirmation
6. Your contract will appear in "My Contracts"

## Contract Parameters

### NFT Contract Configuration
- **Name**: Collection name (e.g., "My Awesome NFTs")
- **Symbol**: Collection symbol (e.g., "MAN")
- **Max Supply**: Maximum NFTs (1 to 1,000,000)
- **Mint Price**: Price per NFT in G tokens
- **Royalty Fee**: Percentage fee on secondary sales (0-10%)
- **Royalty Recipient**: Address to receive royalties

### Factory Configuration
- **Deployment Fee**: 0.1G (configurable by admin)
- **Treasury**: Address receiving deployment fees
- **Max Supply Limit**: 1,000,000 NFTs per contract
- **Max Royalty**: 10% (1000 basis points)

## Security Features

### Factory Security
- ReentrancyGuard prevents reentrancy attacks
- Pausable for emergency stops
- Owner controls for admin functions
- Input validation on all parameters

### NFT Contract Security
- OpenZeppelin base contracts
- Owner-only admin functions
- Safe minting with supply limits
- Secure withdrawal mechanisms
- Emergency withdrawal capability

## Gas Optimization

### Efficient Design
- Immutable variables for gas savings
- Minimal storage reads
- Batch operations support
- Event-based tracking

### Cost Structure
- **Factory Deployment**: ~2-3M gas
- **NFT Contract Deployment**: ~0.1G + gas fees
- **Single NFT Mint**: ~100k gas
- **Batch Mint (10 NFTs)**: ~500k gas

## Events & Monitoring

### Factory Events
- `ContractDeployed` - New contract deployed
- `DeploymentFeeUpdated` - Fee changed
- `TreasuryUpdated` - Treasury address changed

### NFT Events
- `NFTMinted` - Single NFT minted
- `BatchMinted` - Multiple NFTs minted
- `MintStateChanged` - Minting enabled/disabled

## Error Handling

### Common Errors
- "Insufficient deployment fee" - Need at least 0.1G
- "Max supply reached" - Cannot mint more NFTs
- "Minting is disabled" - Owner has paused minting
- "Invalid royalty fee" - Fee exceeds 10%

### Validation
- All addresses checked for zero address
- Supply limits enforced
- Royalty fees capped at 10%
- String inputs validated for length

## Upgradability

The contracts are **not upgradeable** by design for security and decentralization. Each deployed NFT contract is fully owned by the deployer with no admin backdoors.

## Integration Guide

### Frontend Integration
1. Use wagmi hooks for contract interaction
2. Handle transaction states properly
3. Implement proper error handling
4. Show loading states during deployment

### Backend Integration
1. Listen for deployment events
2. Index deployed contracts
3. Track contract statistics
4. Monitor factory health

## Testing

### Local Testing
```bash
npx hardhat test
npx hardhat coverage
```

### Mainnet Testing
1. Deploy to testnet first
2. Test all functions thoroughly
3. Verify contracts on explorer
4. Monitor gas costs

## Support

For technical support or questions:
1. Check the contract documentation
2. Review the deployment logs
3. Verify transaction on Gravity explorer
4. Contact development team

---

**⚠️ Important Security Notes:**
- Never share private keys
- Always verify contract addresses
- Test on testnet before mainnet
- Keep deployment private keys secure
- Monitor contract activity regularly