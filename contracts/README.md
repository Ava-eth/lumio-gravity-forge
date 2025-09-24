# Lumio Smart Contracts

This repository contains the smart contracts for the Lumio NFT marketplace platform.

## Contract Architecture

### 📁 Directory Structure

```
contracts/
├── tokens/
│   └── LumioNFT.sol           # Main NFT contract with royalty support
├── marketplace/
│   └── LumioMarketplace.sol   # Marketplace for buying/selling NFTs
├── governance/
│   └── LumioGovernance.sol    # Creator verification and governance
├── collections/
│   └── LumioCollection.sol    # Collection contracts with minting phases
└── AdvancedNFTMarketplace.sol # Legacy combined contract
```

## Contract Overview

### 🎨 LumioNFT (`contracts/tokens/LumioNFT.sol`)
- **Purpose**: ERC721 NFT contract with royalty support
- **Features**:
  - Mint individual or batch NFTs
  - Built-in royalty system (EIP-2981)
  - Creator tracking and attribution
  - Metadata URI management

### 🏪 LumioMarketplace (`contracts/marketplace/LumioMarketplace.sol`)
- **Purpose**: Decentralized marketplace for trading NFTs
- **Features**:
  - Fixed price listings with expiration
  - Auction system with reserve prices
  - Automatic royalty distribution
  - Platform fee management
  - Support for any ERC721 token

### 🏛️ LumioGovernance (`contracts/governance/LumioGovernance.sol`)
- **Purpose**: Creator verification and platform governance
- **Features**:
  - Creator verification system
  - Governance proposals and voting
  - Verification criteria management
  - Batch operations for efficiency

### 📚 LumioCollection (`contracts/collections/LumioCollection.sol`)
- **Purpose**: Collection-specific NFT contracts
- **Features**:
  - Phased minting (presale, public, etc.)
  - Whitelist functionality
  - Per-wallet mint limits
  - Collection metadata management

## Deployment & Verification

### Prerequisites

```bash
npm install
```

### Environment Setup

Create a `.env` file:
```env
PRIVATE_KEY=your_private_key_here
GRAVITY_EXPLORER_API_KEY=your_api_key_here
```

### Deploy Contracts

```bash
# Deploy to local hardhat network
npx hardhat run scripts/deploy.ts --network localhost

# Deploy to Gravity mainnet
npx hardhat run scripts/deploy.ts --network gravity

# Deploy to testnet
npx hardhat run scripts/deploy.ts --network gravityTestnet
```

### Verify Contracts

1. Update contract addresses in `scripts/verify.ts`
2. Run verification:

```bash
npx hardhat run scripts/verify.ts --network gravity
```

## Testing

```bash
# Run all tests
npx hardhat test

# Run with coverage
npx hardhat coverage

# Run specific test file
npx hardhat test test/LumioNFT.test.ts
```

## Security Features

### 🔒 Access Control
- **Ownable**: Admin functions protected
- **ReentrancyGuard**: Protection against reentrancy attacks
- **Pausable**: Emergency pause functionality

### 💰 Economic Security
- **Royalty Caps**: Maximum royalty percentages enforced
- **Fee Limits**: Platform fees capped at reasonable levels
- **Reserve Prices**: Auction protection for sellers

### 🛡️ Input Validation
- **Parameter Bounds**: All inputs validated
- **Address Validation**: Zero address checks
- **Timestamp Validation**: Time-based logic protected

## Gas Optimization

- **Batch Operations**: Multiple NFTs in single transaction
- **Efficient Storage**: Packed structs and optimized layouts
- **View Functions**: Off-chain data fetching
- **Event Indexing**: Efficient log filtering

## Integration Guide

### Frontend Integration

```javascript
// Example: Mint NFT
const mintTx = await lumioNFT.mintNFT(
  userAddress,
  "ipfs://metadata-hash",
  250 // 2.5% royalty
);

// Example: List on marketplace
const listTx = await lumioMarketplace.listItem(
  nftContract,
  tokenId,
  ethers.utils.parseEther("1.0"), // 1 ETH
  86400 // 24 hours
);
```

### Backend Integration

```javascript
// Listen for events
lumioNFT.on("TokenMinted", (tokenId, creator, owner, tokenURI, royaltyFee) => {
  console.log(`New NFT minted: ${tokenId}`);
  // Update database
});

lumioMarketplace.on("ItemSold", (listingId, buyer, price) => {
  console.log(`Item sold for ${ethers.utils.formatEther(price)} ETH`);
  // Process sale
});
```

## Contract Addresses

### Mainnet (Gravity)
- **LumioNFT**: `0x...` (Update after deployment)
- **LumioMarketplace**: `0x...` (Update after deployment)
- **LumioGovernance**: `0x...` (Update after deployment)

### Testnet
- **LumioNFT**: `0x...` (Update after deployment)
- **LumioMarketplace**: `0x...` (Update after deployment)
- **LumioGovernance**: `0x...` (Update after deployment)

## Upgradeability

The contracts are designed to be non-upgradeable for security and decentralization. However, governance mechanisms allow for:

- Platform fee adjustments (within limits)
- Creator verification criteria updates
- Emergency pause capabilities
- Treasury address updates

## License

MIT License - See [LICENSE](../LICENSE) file for details.

## Contributing

1. Fork the repository
2. Create feature branch
3. Add comprehensive tests
4. Ensure all tests pass
5. Submit pull request

## Support

For technical support or questions:
- Create an issue in the repository
- Join our Discord community
- Check the documentation at [docs.lumio.dev](https://docs.lumio.dev)