# LUMIO Base Chain Contracts

> NFT Marketplace + DeFi contracts for Base Mainnet (chainId: 8453)

## Architecture

These contracts mirror the Gravity chain deployment but add **multi-token payment** support.
When a user switches networks in the frontend, the contract config automatically switches
to the corresponding Base addresses — no ambiguity.

## Supported Payment Tokens (Base)

| Token | Address | Decimals |
|-------|---------|----------|
| ETH   | Native  | 18       |
| USDC  | `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` | 6 |
| WETH  | `0x4200000000000000000000000000000000000006` | 18 |

## Contracts

| Contract | Purpose |
|----------|---------|
| `LumioPaymentManager.sol` | Shared payment router + Chainlink price feed integration |
| `NFTCollectionFactoryBase.sol` | Factory V3 port with ETH/USDC/WETH minting |
| `LumioMarketplaceBase.sol` | Marketplace V2 port with multi-token listings & offers |
| `TheOpenMarketBase.sol` | Open Market V2 port with multi-token support |
| `CollectionStatsHelperBase.sol` | Stats helper ported for Base marketplace addresses |
| `LumioSwapRouter.sol` | DEX AMM (constant-product) ported for Base |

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
5. Test on `/omp-test` with Base network selected
