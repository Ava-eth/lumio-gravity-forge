## Quick context for code-completion agents

This repo is a Vite + React TypeScript frontend combined with Hardhat Solidity contracts and deployment scripts. Key responsibilities:

- Frontend: `src/` (React, shadcn-ui, Tailwind). Entry: `src/main.tsx`, primary app in `src/App.tsx`.
- On-chain config: `src/config/contracts.ts` contains deployed contract addresses and ABIs (exported as `as const`). Update these after deployments.
- Wallet & RPC: `src/config/wagmi.ts` defines the Gravity chain (id 1625) and Wagmi connectors (MetaMask, WalletConnect). Use the chain and connector metadata there when adding wallet features.
- Contracts & tooling: Solidity contracts live in `contracts/`. Hardhat config is `hardhat.config.ts` (networks: `gravity`, `localhost`). Deployment helpers: `scripts/deploy.ts`, `scripts/verify.ts`.

## What to do when editing code

- When you change contract addresses or ABIs, update `src/config/contracts.ts` (the UI imports constants from there). Examples: `MARKETPLACE_CONTRACT_ADDRESS`, `NFT_COLLECTION_FACTORY_CONFIG`.
- Prefer using existing hooks and patterns under `src/hooks/` (hook filenames start with `use` and return typed data compatible with React Query). Look for `use-*.tsx` patterns.
- UI components are under `src/components/` organized by feature (marketplace, nft, collections, etc.). Follow existing prop and styling patterns (Tailwind + class-variance-authority + shadcn components).

## Developer workflows (commands)

- Install: `npm ci` or `npm i` (project uses npm / Vite)
- Dev server: `npm run dev` (starts Vite live-reload)
- Build: `npm run build` (Vite production build)
- Preview build: `npm run preview`
- Lint: `npm run lint`

Smart-contract workflows

- Compile & run a script locally: `npx hardhat compile` then `npx hardhat run scripts/deploy.ts --network gravity` (set `PRIVATE_KEY` in env for network deployments).
- The `hardhat.config.ts` expects `process.env.PRIVATE_KEY` for deploying. Etherscan verification uses `etherscan.apiKey.gravity` — set that env var for `verify` operations.

## Conventions & patterns specific to this repo

- Contract ABIs and addresses are centralized in `src/config/contracts.ts` and exported as `const` objects; prefer reusing these instead of hardcoding addresses.
- Contract ABIs use an explicit `as const` typing — preserve that style for new ABI exports to keep literal typing.
- Wagmi config lives in `src/config/wagmi.ts` and includes a hard-coded WalletConnect `projectId` and chain metadata; update this file when changing chain or connector behavior.
- The frontend uses React Query (`@tanstack/react-query`) globally (`src/main.tsx`). Use QueryClient patterns and cache keys consistent with existing hooks.
- **Helper contracts**: view-only contracts (e.g., `CollectionStatsHelper`) aggregate data from multiple sources (Factory, Marketplace) to reduce RPC calls. Each helper gets its own config file (`src/config/*-helper.ts`) and hook (`src/hooks/use*Helper.ts`). Deploy with `npx hardhat compile --force` if you hit stack depth errors (enable `viaIR` in `hardhat.config.ts`).

## Integration points to watch

- Gravity chain RPC: `https://rpc.gravity.xyz` and explorer `https://explorer.gravity.xyz` (see `src/config/contracts.ts` and `hardhat.config.ts`).
- IPFS: `ipfs-http-client` is a declared dependency — uploads or metadata interactions will likely use it.
- Supabase and other integrations live under `src/integrations/` and `src/services/` — check these folders when working on backend interactions.
- **CollectionStatsHelper** (`0x59fa25258B7b45F6aE320a33c9E421A81EeD5444`): aggregates collection stats (supply, holders, floor price, listings, auctions) from Factory + Open Marketplace. Config: `src/config/stats-helper.ts`, hook: `src/hooks/useCollectionStatsHelper.ts`. Use `useAllCollectionStats()` for trending/analytics features instead of individual contract queries.

## Examples (copyable snippets)

- Update frontend address after deploy (example):

  - edit `src/config/contracts.ts` and set `MARKETPLACE_CONTRACT_ADDRESS` to the new address printed by `scripts/deploy.ts`.

- Deploy to Gravity network (env):

  - Windows PowerShell example: `$env:PRIVATE_KEY="0x..."; npx hardhat run scripts/deploy.ts --network gravity`

## When unsure

- Prefer modifying `src/config/*` rather than scattering addresses.
- Search for the hook or component in `src/hooks` and `src/components` before adding a new pattern — maintain existing folder organization.

If anything here is unclear or you'd like more examples (e.g., common hook signatures or a canonical example for adding a new contract), tell me which area and I'll expand the file.
