## Architecture Overview

**LUMIO NFT Marketplace** - Full-stack Web3 app on Gravity Chain (id: 1625)

- **Frontend**: Vite + React + TypeScript + shadcn-ui + Tailwind CSS
- **Smart Contracts**: Solidity 0.8.21 with Hardhat 3.x (NO Hardhat Toolbox - import plugins individually)
- **Web3**: Wagmi v2 + Viem for blockchain interactions
- **Backend**: Supabase (auth, database, edge functions)
- **Storage**: IPFS via Pinata (metadata & assets)
- **Dev Environment**: Dev container on Ubuntu 24.04 LTS with Docker, Node.js, Git, Hardhat pre-configured

### Key Smart Contracts (Gravity Mainnet)

1. **NFTCollectionFactory** (`0xB1d1143d1b693b348c3b60936b27F4B24D68D131`) - Deploy ERC721 collections with royalties
2. **TheOpenMarket** (`0x8Aa4264b11dDceb272DE50CE5792D3B299845184`) - Marketplace for external/public NFT collections (any Gravity collection)
3. **Main Lumio Marketplace** (`0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473`) - Marketplace for Lumio Factory collections only
4. **CollectionStatsHelper** (`0x59fa25258B7b45F6aE320a33c9E421A81EeD5444`) - Aggregates stats from Factory + both marketplaces (reduces RPC calls)

**Note:** There are TWO marketplace contracts - TheOpenMarket (for all external collections) and Main Lumio Marketplace (for Factory collections only). Make sure to use the correct contract address based on collection type.

## Critical Code Patterns

### Contract Integration Pattern

**ALWAYS update `src/config/contracts.ts` after deploying contracts** - this is the single source of truth for addresses and ABIs.

```typescript
// Example: All ABIs use "as const" for literal typing
export const NFT_COLLECTION_FACTORY_CONFIG = {
  address: "0xB1d...",
  abi: [...] as const,  // ← REQUIRED for type safety
} as const;
```

### Hook Pattern (React Query + Wagmi)

All hooks follow this structure - check `src/hooks/use*.ts` for 83 examples:

```typescript
// Read pattern (useReadContract + React Query)
export function useCollectionStats(address: string) {
  return useReadContract({
    address: STATS_HELPER_ADDRESS,
    abi: STATS_HELPER_ABI,
    functionName: 'getCollectionStats',
    args: [address as `0x${string}`],
    query: {
      refetchInterval: 15000, // Auto-refresh
      enabled: !!address,
    },
  });
}

// Write pattern (useWriteContract + useWaitForTransactionReceipt)
const { writeContract, data: hash } = useWriteContract();
const { isSuccess } = useWaitForTransactionReceipt({ hash });

// Supabase query pattern
export function useCollections() {
  return useQuery({
    queryKey: ['collections'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('collections')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}
```

**Key conventions:**
- Hooks invalidate React Query cache with `queryClient.invalidateQueries({ queryKey: ['namespace'] })`
- Event listeners auto-refresh data using `useWatchContractEvent` (see `src/hooks/useCollectionStatsHelper.ts`)
- Cache keys match pattern: `['feature-name', address/id]`
- Data sources priority: IndexedDB (instant cache) → Indexer API (fast) → Supabase (medium) → Blockchain RPC (slow, fallback only)
- **NEW:** External NFT data now fetched from Cloudflare Worker Indexer API first, then falls back to blockchain if needed

### Data Fetching Strategy (Critical for Performance)

**Hybrid NFT Fetching** (`useWalletNFTsHybrid`, `useIndexerNFTs`, `useCollectionNFTs`) prioritizes data sources to minimize RPC calls:

```typescript
// ❌ INEFFICIENT: Direct blockchain calls for every NFT
collections.forEach(c => {
  useReadContract({ address: c, functionName: 'balanceOf' });
});

// ✅ EFFICIENT: Prioritize cache layers + external indexer
const { dataSource } = useWalletNFTsHybrid(address);
// Returns: 'indexeddb' (instant) → 'indexer-api' (fast) → 'supabase' → 'blockchain' (slow)

// For external collections, use indexer API first
const { data: nfts } = useIndexerNFTs(walletAddress, page, limit);
// Fetches from Cloudflare Worker API, falls back to blockchain if needed
```

Four-tier strategy:
1. **IndexedDB**: 0ms - Instant local cache (browser storage)
2. **Indexer API**: 100-200ms - Cloudflare Worker with pre-indexed Gravity NFT data (NEW)
3. **Supabase**: 200-500ms - Database query for Lumio Factory collections
4. **Blockchain RPC**: 2000ms+ - Live RPC calls as fallback only

See `src/hooks/useWalletNFTsHybrid.ts` for implementation pattern. Cache layer utilities in `src/lib/indexeddb-cache.ts` and `src/database/`.

**Cache Invalidation:**
- Manual: After marketplace operations (list/delist/buy/sell)
- Automatic: Real-time Supabase subscriptions via `useWatchContractEvent`
- TTL: 30 second expiry in IndexedDB (configurable)

See `CACHING_SYSTEM.md` for complete documentation of the 3-layer architecture.

### Component Styling Pattern

Uses `cn()` utility (tailwind-merge + clsx) for conditional classes:

```typescript
import { cn } from "@/lib/utils";

<div className={cn("base-classes", condition && "conditional-classes", className)} />
```

shadcn components are in `src/components/ui/` - extend, don't modify them directly.

## Developer Workflows

### Frontend Development

```bash
# Linux/Bash (dev container)
npm i                    # Install dependencies
npm run dev             # Dev server (http://localhost:5173)
npm run build           # Production build
npm run build:dev       # Development mode build
npm run lint            # ESLint check
```

```powershell
# Windows/PowerShell
npm i
npm run dev
npm run build
npm run build:dev
npm run lint
```

### Smart Contract Development

**Important:** Hardhat 3.x requires `viaIR: true` in `hardhat.config.ts` to avoid "stack too deep" errors in complex contracts. ✅ Already enabled.

```bash
# Linux/Bash (dev container)
npx hardhat compile
npx hardhat compile --force                                      # Force recompile if stuck
PRIVATE_KEY="0x..." npx hardhat run scripts/deploy.ts --network gravity
npx hardhat run scripts/deploy-stats-helper.ts --network gravity
```

```powershell
# Windows/PowerShell
$env:PRIVATE_KEY="0x..."; npx hardhat run scripts/deploy.ts --network gravity
npx hardhat run scripts/deploy-stats-helper.ts --network gravity
```

**After deployment:**
1. Copy contract address from console output
2. Update `src/config/contracts.ts` with new address and ABI
3. Copy ABI from `artifacts/contracts/ContractName.sol/ContractName.json`
4. Run `npm run dev` to test integration

### Supabase Workflows

Database schema in `supabase/migrations/*.sql` (142 migrations - use semantic search to find tables).

```powershell
# Migrations auto-applied via Supabase dashboard
# Local dev: Install Supabase CLI and run `supabase start`
```

Key tables: `users`, `collections`, `nfts`, `marketplace_items`, `activities`, `floor_price_cache`

### Environment Configuration

**No `.env.example` exists** - configuration is hardcoded in `src/integrations/supabase/client.ts`:

```typescript
const SUPABASE_URL = "https://qgpfqigfgnlexepgkncd.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "eyJhbGci..."; // Anon key (safe for frontend)
```

**For contract deployment:**
- Set `PRIVATE_KEY` environment variable before running Hardhat scripts
- Linux/Bash: `PRIVATE_KEY="0x..." npx hardhat run scripts/deploy.ts --network gravity`
- Windows/PowerShell: `$env:PRIVATE_KEY="0x..."; npx hardhat run scripts/deploy.ts --network gravity`

**Vite Config:**
- Dev server: `http://localhost:8080` (port 8080, not 5173)
- Path alias: `@` → `./src`
- SWC plugin for fast React refresh

## Integration Points

### Gravity Chain Config

- RPC: `https://rpc.gravity.xyz`
- Explorer: `https://explorer.gravity.xyz`
- Chain ID: 1625
- Config: `src/config/wagmi.ts` exports `gravityChain` and Wagmi connectors

### IPFS Integration

Service wrapper in `src/services/ipfs.ts` handles uploads via Supabase edge function:

```typescript
// Upload to Pinata via secure edge function
const result = await IPFSService.uploadFile(file); // → { hash, url, size }
const metadata = await IPFSService.uploadMetadata(nftMetadata); // → IPFS hash
```

Max file size: 5MB. Gateways: ipfs.io, Pinata, Cloudflare.

### Supabase Integration

Client in `src/integrations/supabase/client.ts`:

```typescript
import { supabase } from "@/integrations/supabase/client";
// Use in hooks with React Query for caching
```

### External NFT Indexer API

**NEW: Cloudflare Worker API** - Indexes all Gravity blockchain NFT collections (1,500+ collections)

**Base URL:** `https://lumio-nft-api.possibleorieke.workers.dev/v1`

**Key Endpoints:**
- `GET /collections?page=1&limit=50` - List all Gravity NFT collections
- `GET /collection/{address}` - Collection details (name, symbol, total_supply)
- `GET /collection/{address}/index?page=1&limit=50` - NFTs in collection with metadata
- `GET /wallet/{address}?page=1&limit=50` - NFTs owned by wallet address
- `GET /nft/{collectionAddress}/{tokenId}` - Single NFT details with metadata
- `GET /health` - API health check

**Important Notes:**
- This API indexes **ALL** Gravity blockchain NFT collections, not just Lumio Factory collections
- Supports pagination for large datasets
- Returns metadata enriched from IPFS/tokenURI when available
- Used by `useIndexerNFTs`, `useExternalCollectionStats`, `useCollectionNFTs` hooks
- Fallback: If API data is missing, hooks fetch directly from blockchain via RPC

**See `INDEXER_API_ENHANCEMENT_SPEC.md` for:**
- Complete API specification
- Open Marketplace integration details
- Event tracking implementation
- Database schema for sales/stats tracking

### Helper Contract Pattern (Critical for Performance)

**Problem:** Fetching data for 50+ collections = 200+ RPC calls  
**Solution:** `CollectionStatsHelper` aggregates everything in 1 call

```typescript
// ❌ BAD: Multiple calls per collection
collections.forEach(c => {
  useReadContract({ functionName: 'totalSupply', address: c });
  useReadContract({ functionName: 'maxSupply', address: c });
  // ... 5 more calls
});

// ✅ GOOD: Single call for all collections
const { data: allStats } = useAllCollectionStats(); // Returns array of structs
```

Each helper contract needs:
1. Solidity contract in `contracts/`
2. Config file: `src/config/*-helper.ts` (address + ABI)
3. Hook: `src/hooks/use*Helper.ts` (React Query wrapper)

## Project-Specific Gotchas

1. **Wagmi v2 Breaking Change**: Import from `wagmi/connectors`, not `@wagmi/connectors` for connectors
2. **Bash vs PowerShell env vars**: Bash uses `PRIVATE_KEY="0x..."`, PowerShell uses `$env:PRIVATE_KEY="0x..."`
3. **ABI Type Safety**: Always export ABIs `as const` or Wagmi loses type inference
4. **Stack Too Deep**: Enable `viaIR: true` in Hardhat config for complex contracts
5. **Event Decoding**: Use `decodeEventLog` from Viem to parse transaction receipts (see `src/hooks/useNFTCollectionFactory.ts:40`)
6. **React Query Keys**: Match existing patterns - check `src/hooks/` for conventions before creating new keys
7. **Contract Address Updates**: Changes to contract addresses MUST be in `src/config/contracts.ts` - this is the single source of truth
8. **NFT Data Sources**: When building hooks, prefer IndexedDB → Indexer API → Supabase → Blockchain order to minimize RPC costs
9. **Marketplace Distinction**: There are TWO marketplaces - TheOpenMarket (`0x8Aa4...`) for external collections and Main Lumio Marketplace (`0x1563...`) for Factory collections. Use the correct contract based on collection type.
10. **Indexer API Usage**: For external/Gravity collections, always try `useIndexerNFTs` or fetch from Indexer API before falling back to blockchain RPC calls
11. **Supabase RLS Silent Failures**: RLS policies can silently block updates (returns 200 OK with empty array). Always add `.select()` to UPDATE queries to verify data was actually modified. Check `pg_policies` table to debug.
12. **Admin Panel Verification**: Two separate components exist:
    - `CollectionVerificationManager.tsx` - Lumio Factory collections (uses `setCollectionAllowed`)
    - `VerificationRequestsAdmin.tsx` - Open Marketplace external collections (uses `setCollectionVerified`)
13. **Database Schema Validation**: Before updating database fields, verify column exists using `node check-table-schema.mjs` - non-existent columns cause silent failures
14. **RLS Policy Debugging**: Admin update policies should use `auth.uid()` joined with `users` table, NOT `current_setting('request.jwt.claim.*')` which returns NULL with anon key
11. **Supabase RLS Silent Failures**: RLS policies can silently block updates (returns 200 OK with empty array). Always add `.select()` to UPDATE queries to verify data was actually modified. Check `pg_policies` table to debug.
12. **Admin Panel Verification**: Two separate components exist:
    - `CollectionVerificationManager.tsx` - Lumio Factory collections (uses `setCollectionAllowed`)
    - `VerificationRequestsAdmin.tsx` - Open Marketplace external collections (uses `setCollectionVerified`)
13. **Database Schema Validation**: Before updating database fields, verify column exists using `node check-table-schema.mjs` - non-existent columns cause silent failures
14. **RLS Policy Debugging**: Admin update policies should use `auth.uid()` joined with `users` table, NOT `current_setting('request.jwt.claim.*')` which returns NULL with anon key

## Testing & Debugging

### Contract Testing

**Manual Contract Verification:**
```bash
# Test stats helper contract directly
node test-stats-helper.mjs

# Test dual marketplace configuration
# Open test-dual-marketplace.html in browser
```

**Diagnostics Pages:**
- `/omp-test` - Test Open Marketplace with 3 tabs (Wallet NFTs, Active Listings, All Items)
- `MarketplaceDiagnostics.tsx` exists but not routed - add route to test marketplace fee configuration

**Diagnostic Scripts:**
Root directory contains utility scripts for blockchain/database debugging:
- `test-stats-helper.mjs` - Verify CollectionStatsHelper contract integration
- `check_nft.mjs`, `check_wallet_nft.mjs` - NFT ownership verification
- `check-activities.mjs` - Activity tracking diagnostics
- `check-db-data.mjs` - Database integrity checks
- `analyze-database-usage.mjs`, `analyze-unused-code.mjs` - Code analysis tools

Run with: `node <script-name>.mjs`

### Supabase RLS Debugging

**Critical: RLS policies can silently block updates!**

When Supabase UPDATE returns `{ data: [], error: null }` (200 OK but empty), the RLS policy blocked it.

```sql
-- Check RLS policies for a table
SELECT policyname, cmd, qual, with_check 
FROM pg_policies 
WHERE tablename = 'your_table_name';

-- Test update directly in SQL Editor (bypasses RLS)
UPDATE collection_verification_requests 
SET status = 'verified' 
WHERE id = 'uuid-here';

-- If SQL works but API doesn't = RLS issue
```

**Common RLS Mistakes:**
```sql
-- ❌ BROKEN: JWT claims don't exist with anon key
WHERE wallet_address = current_setting('request.jwt.claim.wallet_address', true)

-- ✅ FIXED: Use auth.uid() and join with users table
WHERE u.id = auth.uid()
```

**Debug Pattern in TypeScript:**
```typescript
// Always add .select() to see what was updated
const { data, error } = await supabase
  .from('my_table')
  .update({ status: 'verified' })
  .eq('id', requestId)
  .select();  // ← Add this!

console.log('Update result:', { data, error });
// If data is empty array = RLS blocked the update
```

### React Query Debugging

```typescript
// Check cache key patterns
queryKey: ['collections', walletAddress]  // ✅ Correct
queryKey: ['collections']                  // ❌ Won't invalidate per-wallet

// View query client state in React Query DevTools
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
<ReactQueryDevtools initialIsOpen={false} />

// Force cache invalidation
queryClient.invalidateQueries({ queryKey: ['collections', address] });
```

### Data Source Diagnostics

```typescript
// Check which data source is being used
const { dataSource } = useWalletNFTsHybrid(address);
console.log('Data source:', dataSource); 
// 'indexeddb' = instant cache hit ⚡
// 'supabase' = medium speed 🌐
// 'blockchain' = slow RPC call 📊
// 'none' = no data found ⚠️

// Clear local cache if debugging
await indexedDB.deleteDatabase('nft-cache');
```

## File Structure Quick Reference

```
src/
├── config/           # Contract addresses, ABIs, Wagmi config (EDIT AFTER DEPLOYS)
├── hooks/            # 83 React Query + Wagmi hooks (use-*.ts pattern)
├── components/       # Feature-organized components (marketplace, nft, collections, etc.)
│   └── ui/          # shadcn components (accordion, button, dialog, etc.)
├── services/         # IPFS, external APIs
├── integrations/     # Supabase client + types
├── database/         # Local cache utilities (IndexedDB)
└── lib/             # Utilities (cn() for classnames)

contracts/           # Solidity source files
scripts/             # Deployment scripts (deploy.ts, deploy-factory.ts, etc.)
supabase/migrations/ # SQL schema (142 files, use search to find tables)
*.mjs                # Diagnostic scripts (test-stats-helper.mjs, check-*.mjs, etc.)
```

## Common Implementation Patterns

### Adding a New Feature Hook

1. **Read data via contract:**
   ```typescript
   export function useMyData(address: string) {
     return useReadContract({
       address: CONTRACT_ADDRESS,
       abi: CONTRACT_ABI,
       functionName: 'getData',
       args: [address as `0x${string}`],
       query: { 
         enabled: !!address,
         refetchInterval: 15000,
       },
     });
   }
   ```

2. **Write data with transaction receipt:**
   ```typescript
   const { writeContract, data: hash } = useWriteContract();
   const { isSuccess } = useWaitForTransactionReceipt({ hash });
   ```

3. **Cache invalidation after write:**
   ```typescript
   if (isSuccess) {
     queryClient.invalidateQueries({ queryKey: ['my-namespace', address] });
   }
   ```

### Querying Supabase

```typescript
export function useMyData() {
  return useQuery({
    queryKey: ['my-data'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('my_table')
        .select('*');
      if (error) throw error;
      return data;
    },
  });
}
```

### Using Hybrid Data Fetching

For NFT/collection queries that need instant UI updates:

```typescript
// Don't fetch from blockchain if we have cache or indexer data
const { data, dataSource } = useWalletNFTsHybrid(address);
// React immediately if IndexedDB has data
// Then refresh from Indexer API/Supabase/blockchain in background

// For external Gravity collections, use Indexer API hook
const { data: walletNFTs } = useIndexerNFTs(walletAddress, 1, 50);
// Returns: { nfts: IndexerNFT[], pagination: { page, total, hasMore } }

// For collection NFT lists
const { data: collectionNFTs } = useCollectionNFTs(collectionAddress);
// Fetches from Indexer API first, enriches with blockchain data if needed
```

## Need Help?

- **Contract addresses or ABIs?** → `src/config/contracts.ts` (single source of truth)
- **Hook already exists?** → Search `src/hooks/use*.ts` (90+ hooks - likely something similar exists)
- **Component patterns?** → Look in `src/components/[feature]/` (e.g., marketplace/, nft/, collections/)
- **Database schema?** → Search `supabase/migrations/*.sql` (142 migration files - use semantic search)
- **API documentation?** → See `INDEXER_API_ENHANCEMENT_SPEC.md` for Cloudflare Worker API details
- **Deployment/env errors?** → Check `viaIR: true` in `hardhat.config.ts`, verify PRIVATE_KEY format
- **Data not showing?** → Use `/omp-test` page for marketplace items (MarketplaceDiagnostics page exists but needs routing)
- **Slow performance?** → Prefer Indexer API (`useIndexerNFTs`) or `useWalletNFTsHybrid` over direct contract calls
- **RPC errors?** → Implement helper contract pattern (see CollectionStatsHelper) to batch queries, OR use Indexer API for external collections
- **Test contracts?** → Run `node test-stats-helper.mjs` or open `test-dual-marketplace.html`
- **External NFT collections?** → Use `useIndexerNFTs` or `useExternalCollectionStats` hooks that query Cloudflare Worker API
- **RLS policy issues?** → Always add `.select()` to UPDATE queries; verify with `SELECT * FROM pg_policies WHERE tablename = 'your_table'`
- **Admin verification not working?** → Check which system: Factory collections use `CollectionVerificationManager.tsx`, external collections use `VerificationRequestsAdmin.tsx`
- **Database field missing?** → Run `node check-table-schema.mjs` to verify column exists before updating
