# LUMIO Base Chain Contracts

> NFT Marketplace + Launchpad contracts for Base Mainnet (chainId: 8453)

## Architecture

These contracts mirror the Gravity chain deployment but **platform fees are paid in ERC20 $G** instead of native currency.
- **Platform fees** (deployment, listing, marketplace %) → ERC20 $G via `transferFrom`
- **Trading** (buy/sell/bid/contribute) → Native ETH
- **Creator revenue** (mint price, sale proceeds) → Native ETH
- **Royalties** → Native ETH

Users must `approve()` the contract for $G before interacting with fee-bearing functions.

## Supported Tokens (Base)

| Token | Address | Decimals | Usage |
|-------|---------|----------|-------|
| ETH   | Native  | 18       | Trading, contributions, royalties |
| $G    | `0x9C7BEBa8F6eF6643aBd725e45a4E8387eF260649` | 18 | Platform fees |
| USDC  | `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` | 6 | Pay token option (OpenMarket) |

## Contracts

| Contract | Purpose |
|----------|---------|
| `LumioPaymentManager.sol` | Shared Chainlink price feed integration |
| `NFTCollectionFactoryBase.sol` | Factory V3 port — deploy/mint fees in $G |
| `LaunchpadFactoryBase.sol` | Launchpad port — deploy/launch fees in $G, contributions in ETH |
| `LumioMarketplaceBase.sol` | Marketplace V2 port — marketplace fee in $G |
| `TheOpenMarketBase.sol` | Open Market V1+V2 port — listing fee & market fee in $G |

## Fee Token Architecture

All contracts accept a `feeToken` constructor parameter and expose `setFeeToken()` for migration.
The fee token is pulled via `SafeERC20.safeTransferFrom()` — users must approve before:
- Deploying collections (550 $G)
- Creating presales (4000 $G)
- Listing NFTs (2 $G)
- Buying/winning auctions (5% nominal in $G)
- Minting (50 $G per NFT)

## Price Feeds (Chainlink on Base)

| Pair     | Feed Address |
|----------|-------------|
| ETH/USD  | `0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70` |
| USDC/USD | `0x7e860098F58bBFC8648a4311b374B1D669a2bc6B` |

## Deployment

```bash
PRIVATE_KEY="0x..." npx hardhat run scripts/deploy-base-contracts.ts --network base
```

## Post-Deployment Checklist

1. Copy addresses from console output
2. Update `src/config/contracts.ts` with Base contract addresses
3. Register factories in Base Marketplace via `addFactory()`
4. Verify contracts on BaseScan
5. Test with Base network selected
6. Ensure frontend adds $G approval step before fee-bearing transactions
