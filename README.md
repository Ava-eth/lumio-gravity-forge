# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/71de00cc-c618-4c68-81d5-c8917f3998eb

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/71de00cc-c618-4c68-81d5-c8917f3998eb) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS
- Solidity (Smart Contracts)
- Hardhat (Contract Development)
- Wagmi v2 + Viem (Web3 Interactions)
- Supabase (Database & Auth)

## Smart Contracts

### Deployed Contracts (Gravity Chain - chainId: 1625)

| Contract | Address | Notes |
|----------|---------|-------|
| Factory V1 | `0xB1d1143d1b693b348c3b60936b27F4B24D68D131` | Legacy - still works |
| Factory V2 | `0xBB2ae18a5c1321B2952e8b0d80f927b9B5a67926` | Default for standard collections |
| Factory V3 | `0x84dC5408d7f500821f5Ef6ca61d9f2bD0912935B` | **NEW** - Multi-phase minting (OG, WL, Public) |
| Marketplace V1 | `0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473` | Factory V1 collections only |
| Marketplace V2 | `0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140` | **Primary** - all factory collections + offers |
| TheOpenMarket V1 | `0x8Aa4264b11dDceb272DE50CE5792D3B299845184` | External NFTs (legacy) |
| TheOpenMarket V2 | `0x041e455Ab27EDc47b46592dBCEF4f43415029daD` | **Primary** - External NFTs + Collection Offers |
| StatsHelper | `0x59fa25258B7b45F6aE320a33c9E421A81EeD5444` | Batch stats aggregation |
| SBT Factory | `0xcbE5ac297A0f2cF14D1D1587b887dd91b63ba748` | Soulbound token collections |

### Key Contracts

1. **NFTCollectionFactory V2/V3** - Deploy and manage NFT collections (V3 adds multi-phase minting)
2. **LumioMarketplace V2** - NFT marketplace for factory collections with offers
3. **TheOpenMarket V2** - External NFT marketplace with collection offers
4. **CollectionStatsHelper** - Aggregates stats from factory and marketplace

### Documentation

- [NFT Creation Guide](./NFT_CREATION_GUIDE.md)
- [Collection & Minting Guide](./COLLECTION_AND_MINTING_GUIDE.md)
- [Stats Helper Guide](./STATS_HELPER_GUIDE.md)
- [Contract Upgrade Guide](./CONTRACT_UPGRADE_GUIDE.md)
- [API Documentation](./API_DOCUMENTATION.md)

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/71de00cc-c618-4c68-81d5-c8917f3998eb) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)
