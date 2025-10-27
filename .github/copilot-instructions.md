# LUMIO Gravity Forge - AI Coding Agent Instructions

## Project Overview
LUMIO is a full-stack NFT marketplace built on **Gravity Alpha Mainnet (Chain ID: 1625)** with smart contract deployment, minting, and trading capabilities. The platform combines React/TypeScript frontend with Supabase backend and Ethereum smart contracts via Wagmi/Viem.

## Tech Stack
- **Frontend**: React 18, TypeScript, Vite, TailwindCSS, shadcn/ui
- **Blockchain**: Wagmi v2, Viem, Ethers v6, Hardhat 3.0.6
- **Backend**: Supabase (PostgreSQL + Edge Functions)
- **Storage**: IPFS via Pinata (for NFT metadata/images)
- **Network**: Gravity Alpha Mainnet only (RPC: https://rpc.gravity.xyz)

## Architecture Patterns

### Smart Contract Integration
Three core factory contracts power the platform:
- **NFT Collection Factory**: `0x445C9Eb92Ae7451144C6d32068274fBd8d1d6bcD` - Deploys ERC721 collections with royalties
- **Marketplace**: `0xAa5528414ce0088f401B8E6553f94c64D36522a9` - Handles listings, sales, auctions
- **SBT Factory**: `0x03d6d90635454adc650ebbf2e7f3cc6cbe3ce5c0` - Soulbound token deployment

All ABIs live in `src/config/contracts.ts`. Never hardcode contract addresses in components—import from config files.

### Dual-State Management
**Critical Pattern**: NFT ownership and metadata are tracked in TWO places:
1. **On-chain**: Smart contracts (source of truth for ownership)
2. **Database**: Supabase tables (enables fast queries, social features)

When updating ownership (mint/transfer/list/delist), ALWAYS sync both:
```typescript
// Example from useMarketplace.ts:
await writeContractAsync({ ... }) // 1. Update blockchain
await supabase.from('nft_metadata').update({ // 2. Sync database
  owner_address: newOwner.toLowerCase(),
  last_synced_at: new Date().toISOString()
})
```

### Custom Hooks Pattern
Business logic lives in `src/hooks/`, not components. Key hooks:
- `useNFTCollectionFactory` - Deploy new ERC721 collections with fees (1500G deployment + collection fees)
- `useMarketplace` - List/delist/buy NFTs, always with 2.5% platform fee
- `useRealNFTMinting` - Mint NFTs with IPFS metadata upload via Pinata
- `useCreatorVerification` - Check Galxe passport + profile completion for verified creator status
- `useActivityRecorder` - Log all transactions to activity feed (call after successful txs)
- `useContractSync` - Background job to reconcile blockchain state with database

Each hook manages its own loading states, error toasts, and network switching. Components should be thin presentation layers.

### Verified Creator System
**Two-tier permission model**:
1. **Unverified Users**: Can browse, mint from public collections (quick mint only), purchase NFTs
2. **Verified Creators**: Above + deploy contracts, upload to IPFS, create NFTs with metadata

Verification requires:
- Complete profile (display_name, bio, avatar_url) - checked in `useCreatorVerification.ts`
- Galxe passport verification - edge function `verify-galxe-passport`

Use `<VerifiedCreatorRoute>` wrapper (see `App.tsx`) to protect creation routes.

## Development Workflows

### Build & Run
```bash
npm run dev          # Start Vite dev server (port 5173)
npm run build        # Production build
npm run build:dev    # Development mode build
npm run preview      # Preview production build
```

### Smart Contract Development
Hardhat config targets Gravity chain only. Private key required in `.env`:
```bash
# Deploy factory contracts
npx hardhat run scripts/deploy-factory.ts --network gravity

# Verify on Gravity Explorer
npx hardhat verify --network gravity CONTRACT_ADDRESS
```

Contract deployment creates event logs that must be parsed to extract addresses—see `useNFTCollectionFactory.ts` for event decoding pattern.

### Database Migrations
Supabase schema: `src/database/schema.sql`. Key tables:
- `users` - Wallet addresses, profiles, verification status
- `nft_metadata` - Off-chain NFT data synced from blockchain
- `live_contracts` - Active collection deployments
- `user_activity` - Transaction history feed

Migrations run via Supabase CLI or dashboard. Always use lowercase addresses for queries.

## Code Conventions

### Wallet Address Handling
```typescript
// ✅ ALWAYS lowercase addresses for database operations
.eq('wallet_address', address.toLowerCase())

// ❌ NEVER compare mixed-case addresses
.eq('wallet_address', address) // Bug: case mismatch
```

### Network Switching
```typescript
// Pattern from useMarketplace.ts:
const ensureGravityChain = async () => {
  if (chain?.id !== gravityChain.id) {
    await switchChainAsync({ chainId: gravityChain.id })
    throw new Error("Network switch required")
  }
}
```
Always check `chain?.id` before transactions. Gravity Chain ID is 1625.

### Transaction Toasts
Use descriptive toasts at each step:
```typescript
toast({ title: "Confirm Purchase", description: `Paying ${price} G + 2.5% fee` })
await writeContractAsync({ ... })
toast({ title: "Transaction Submitted", description: "Waiting for confirmation" })
```

### Error Handling
Wrap blockchain calls in try/catch, extract user-friendly messages:
```typescript
catch (error: any) {
  toast({
    title: "Transaction Failed",
    description: error.shortMessage || error.message || "Unknown error",
    variant: "destructive"
  })
}
```

## Critical Integration Points

### IPFS Upload Flow (Pinata)
1. User uploads image file → `useRealNFTMinting.ts`
2. Image uploaded to Pinata → Get IPFS hash
3. Construct metadata JSON with image URI
4. Upload metadata JSON → Get metadata IPFS hash
5. Mint NFT with tokenURI pointing to metadata
6. Save all URIs to `nft_metadata` table

Pinata JWT keys stored in Supabase edge function environment (not frontend).

### Marketplace Fees
- Platform fee: 2.5% on all sales (hardcoded in marketplace contract)
- Royalties: Per-collection, set during deployment (0-10% typical)
- Deployment fee: 1500G for creating new collections

Fee calculation in `useMarketplace.ts` must match contract logic.

### Activity Feed
Call `useActivityRecorder` hooks after every successful transaction:
```typescript
const { recordMint, recordPurchase } = useActivityRecorder()

// After minting
await mintNFT(...)
recordMint({ collection_address, token_id, transaction_hash })
```

This populates the user activity dashboard and platform analytics.

## Common Pitfalls

1. **Forgetting Database Sync**: After on-chain transfers, update `nft_metadata.owner_address`
2. **Case-Sensitive Addresses**: Always `.toLowerCase()` before database queries
3. **Wrong Network**: Gravity Chain only—no mainnet/testnet support
4. **Missing Verification Check**: Protect IPFS uploads behind `is_verified_creator` check
5. **Event Log Parsing**: Use `decodeEventLog` from Viem, not Ethers, for factory events
6. **Hardcoded Fees**: Read `DEPLOYMENT_FEE` from contract, don't hardcode values

## File Structure Reference
- `src/config/contracts.ts` - All contract addresses/ABIs
- `src/config/wagmi.ts` - Wagmi config, Gravity chain definition
- `src/hooks/` - Business logic hooks (50+ specialized hooks)
- `src/components/providers/WalletProvider.tsx` - Wagmi context wrapper
- `src/integrations/supabase/` - Auto-generated Supabase types
- `scripts/deploy-factory.ts` - Smart contract deployment script

## Edge Cases

### Maintenance Mode
Set `MAINTENANCE_MODE = true` in `App.tsx` to show maintenance page globally.

### Legacy Contract Code
`useNFTContract.ts` is deprecated—it references old singleton pattern. New code uses factory-deployed collections via `useNFTCollectionFactory`.

### Auction System
Marketplace supports auctions but UI is incomplete. `useAuctionTimer` exists but needs frontend components.

## Testing
No formal test suite. Manual testing against Gravity testnet/mainnet required. Use Gravity Explorer (https://explorer.gravity.xyz) to verify transactions.

## Deployment & Lovable.dev Workflow

### Lovable.dev Integration
This project is managed through **Lovable.dev** (https://lovable.dev/projects/71de00cc-c618-4c68-81d5-c8917f3998eb), a no-code platform with AI-powered development.

**Important Workflow Guidelines**:
1. **Let Lovable handle dependency changes** - Don't manually edit `package.json` unless necessary
2. **Auto-deployment** - Changes pushed to repo automatically deploy via Lovable
3. **Local development** - Run `npm install --legacy-peer-deps` if node_modules are missing
4. **Git workflow** - Lovable commits changes automatically; coordinate with team on manual commits

### Dependency Management
```bash
# If you need to work locally and encounter module errors:
npm install --legacy-peer-deps

# Note: --legacy-peer-deps is required due to wagmi version conflicts
# (@wagmi/connectors@4.3.10 requires @wagmi/core@2.9.8 but we use @wagmi/core@2.21.1)
```

### What to Commit vs Ignore
**DO commit**:
- Source code changes (`src/`)
- Configuration updates (`.github/`, `vite.config.ts`, etc.)
- Documentation (`.md` files)
- Smart contract code (`scripts/`, `hardhat.config.ts`)

**DON'T commit** (already gitignored):
- `node_modules/` - Always regenerated
- `.env` - Contains secrets
- `dist/` or `build/` - Build artifacts

### Lovable.dev Best Practices
- Use Lovable's prompt interface for major feature additions
- Manual code edits for quick fixes are fine
- Test locally with `npm run dev` before pushing
- Lovable handles TypeScript config, build setup, and deployment automatically

### Custom Domain
Custom domain configured in Lovable project settings. DNS changes may take up to 48 hours to propagate.
