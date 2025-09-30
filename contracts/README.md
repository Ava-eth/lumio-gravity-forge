# Smart Contracts

## Active Contracts

### NFTCollectionFactory (`contracts/factory/LumioNFTFactory.sol`)

The main factory contract that deploys individual NFT collections.

**Features:**
- ✅ Deploy ERC721 collections with royalties (ERC2981)
- ✅ Configurable fees (owner can update)
- ✅ Built-in treasury system
- ✅ Try-catch error handling
- ✅ Input validation
- ✅ Gas optimization

**Current Deployment:**
- **Address**: `0xf654Fdf75F0780F57eE03B6Ff34feE8CC83744B0`
- **Network**: Gravity Chain (1625)
- **Status**: ⚠️ Needs redeployment with latest code

## Deployment

See [../DEPLOYMENT_GUIDE.md](../DEPLOYMENT_GUIDE.md) for detailed instructions.

Quick deploy:
```bash
npx hardhat run scripts/deploy-collection-factory.ts --network gravity
```

## Contract Architecture

```
NFTCollectionFactory (Factory)
├── createCollection() → Deploys NFTCollection
├── getDeployedCollections() → Returns all collections
└── setFees() → Owner can update fees (owner only)

NFTCollection (Individual Collection)
├── mint() → Public minting (with fee)
├── ownerMint() → Free minting for owner
├── toggleMinting() → Enable/disable minting
├── toggleWhitelist() → Enable/disable whitelist
├── setBaseURI() → Update metadata URI
└── withdraw() → Withdraw earnings to owner
```

## Fee Structure

| Fee Type | Amount | Description |
|----------|--------|-------------|
| Deployment Fee | 1000 G | One-time factory fee |
| Collection Fee | 500 G | Per collection deployed |
| **Total** | **1500 G** | Required to deploy collection |
| Platform Mint Fee | 50 G | Per NFT minted (paid by minter) |

## Security Features

- ✅ Ownable pattern (OpenZeppelin)
- ✅ ERC2981 royalty standard
- ✅ Safe transfer methods (`.call` vs `.transfer`)
- ✅ Input validation (name, symbol, supply limits)
- ✅ Try-catch error handling
- ✅ Gas optimization

## Testing

Currently no test files. To add tests:

```bash
# Create test file
touch test/NFTCollectionFactory.test.ts

# Run tests
npx hardhat test
```

## Verification

After deployment, verify on Gravity Explorer:

```bash
npx hardhat verify --network gravity <FACTORY_ADDRESS>
```

## Previous Contracts (Removed)

The following contracts were removed to eliminate conflicts:
- ❌ `contracts/LumioNFTFactory.sol` (old version)
- ❌ `contracts/LumioNFT.sol` (old version)
- ❌ `contracts/FactoryDeployer.sol` (outdated)
- ❌ `contracts/AdvancedNFTMarketplace.sol` (unused)
- ❌ `contracts/collections/LumioCollection.sol` (duplicate)
- ❌ `contracts/governance/LumioGovernance.sol` (unused)
- ❌ `contracts/marketplace/LumioMarketplace.sol` (unused)
- ❌ `contracts/nft/LumioNFT.sol` (duplicate)
- ❌ `contracts/tokens/LumioNFT.sol` (duplicate)

## Contract Structure

```
contracts/
└── factory/
    └── LumioNFTFactory.sol  ✅ ACTIVE (use this)
```

## Support

For issues or questions:
1. Check [../DEPLOYMENT_GUIDE.md](../DEPLOYMENT_GUIDE.md)
2. Review transaction on Gravity Explorer
3. Check console logs in browser
4. See troubleshooting section in deployment guide
