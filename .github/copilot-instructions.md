## Architecture Overview

**LUMIO NFT Marketplace** - Full-stack Web3 app on Gravity Chain (chainId: 1625)

| Layer | Stack |
|-------|-------|
| Frontend | Vite + React 18 + TypeScript + shadcn-ui + Tailwind CSS |
| Smart Contracts | Solidity 0.8.21 + Hardhat 3.x (viaIR enabled) |
| Web3 | Wagmi v2 + Viem (import connectors from `wagmi/connectors`) |
| Backend | Supabase (auth, PostgreSQL, edge functions, real-time) |
| Storage | IPFS via Pinata |
| Indexer | Cloudflare Worker at `https://lumio-nft-api.possibleorieke.workers.dev/v1` |

### Smart Contracts (Gravity Mainnet)

| Contract | Address | Notes |
|----------|---------|-------|
| Factory V1 | `0xB1d1143d1b693b348c3b60936b27F4B24D68D131` | Legacy - still works |
| Factory V2 | `0xBB2ae18a5c1321B2952e8b0d80f927b9B5a67926` | Default for new collections |
| Marketplace V1 | `0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473` | Factory V1 collections |
| Marketplace V2 | `0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140` | All Factory collections |
| TheOpenMarket | `0x8Aa4264b11dDceb272DE50CE5792D3B299845184` | External NFT collections |
| StatsHelper | `0x59fa25258B7b45F6aE320a33c9E421A81EeD5444` | Batch stats |

**V1/V2 Interop:** Marketplace V2 handles both factory versions via `addFactory()`.

**Default Aliases in `src/config/contracts.ts`:**
```typescript
NFT_COLLECTION_FACTORY_CONFIG = NFT_COLLECTION_FACTORY_V2_CONFIG
MARKETPLACE_CONTRACT_ADDRESS = MARKETPLACE_V2_CONFIG.address
```

## Critical Patterns

### Contract Config (`src/config/contracts.ts`)

Single source of truth for addresses and ABIs. **Update after every deployment.**

```typescript
// ABIs MUST use "as const" for Wagmi type inference
export const NFT_COLLECTION_FACTORY_CONFIG = {
  address: "0xB1d...",
  abi: [...] as const,  // ← REQUIRED
} as const;
```

### Hook Pattern (90+ hooks in `src/hooks/`)

```typescript
// Read: useReadContract + React Query options
export function useCollectionStats(address: string) {
  return useReadContract({
    address: STATS_HELPER_ADDRESS,
    abi: STATS_HELPER_ABI,
    functionName: 'getCollectionStats',
    args: [address as `0x${string}`],
    query: { refetchInterval: 15000, enabled: !!address },
  });
}

// Write: useWriteContract + useWaitForTransactionReceipt
const { writeContract, data: hash } = useWriteContract();
const { isSuccess } = useWaitForTransactionReceipt({ hash });

// Cache invalidation after mutation
if (isSuccess) queryClient.invalidateQueries({ queryKey: ['namespace', address] });

// Event decoding from receipt (see useNFTCollectionFactory.ts)
import { decodeEventLog } from 'viem';
const decoded = decodeEventLog({ abi, data: log.data, topics: log.topics });
```

### Data Fetching Priority (Critical for Performance)

```
IndexedDB (0ms) → Indexer API (100ms) → Supabase (300ms) → Blockchain (2000ms+)
```

```typescript
// ❌ SLOW: Direct blockchain for lists
useReadContract({ functionName: 'balanceOf' });

// ✅ FAST: Use hybrid hooks
const { data, dataSource } = useWalletNFTsHybrid(address);
// dataSource: 'indexeddb' ⚡ | 'supabase' 🌐 | 'blockchain' ⛓️
```

Key hybrid hooks: `useWalletNFTsHybrid`, `useIndexerNFTs`, `useUserNFTsEnrichedFast`

### Component Styling

```typescript
import { cn } from "@/lib/utils";
<div className={cn("base-classes", condition && "conditional", className)} />
```

shadcn components in `src/components/ui/` - extend via composition, don't modify directly.

## Developer Workflows

### Frontend
```powershell
npm i; npm run dev    # Dev server at localhost:8080
npm run build         # Production build (uses Vite)
npm run lint          # ESLint check
```

### Smart Contracts
```powershell
npx hardhat compile   # Compiles to artifacts/
$env:PRIVATE_KEY="0x..."; npx hardhat run scripts/deploy.ts --network gravity
```

**Post-deployment checklist:**
1. Copy new address from console output
2. Copy ABI from `artifacts/contracts/*.sol/*.json`
3. Update `src/config/contracts.ts` with both
4. Test on `/omp-test` diagnostic page

### Supabase
- Migrations: `supabase/migrations/*.sql` (search, don't browse)
- Edge functions: `supabase/functions/*/index.ts`
- Client: `src/integrations/supabase/client.ts`
- Key tables: `users`, `collections`, `nfts`, `nft_metadata`, `marketplace_items`, `activities`

## Integration Points

### Indexer API (External NFTs)
```
GET /wallet/{address}?page=1&limit=50     # NFTs owned by wallet
GET /collection/{address}                  # Collection details
GET /collection/{address}/index?page=1     # NFTs in collection
GET /nft/{collection}/{tokenId}            # Single NFT
```

### Gravity Chain
- RPC: `https://rpc.gravity.xyz`
- Explorer: `https://explorer.gravity.xyz`
- Config: `src/config/wagmi.ts`

### IPFS (Pinata)
```typescript
import { IPFSService } from '@/services/ipfs';
const result = await IPFSService.uploadFile(file);     // → { hash, url }
const metadata = await IPFSService.uploadMetadata(nft); // → IPFS hash
```

## Project-Specific Gotchas

1. **Wagmi v2 Imports**: Use `wagmi/connectors`, NOT `@wagmi/connectors`
2. **ABI Type Safety**: Export ABIs `as const` or Wagmi loses type inference
3. **Stack Too Deep**: `viaIR: true` in `hardhat.config.ts` already handles this
4. **Event Decoding**: Use Viem's `decodeEventLog` (see [useNFTCollectionFactory.ts](src/hooks/useNFTCollectionFactory.ts#L83))
5. **V1/V2 Selection**: Use V2 configs for new features, V1 only for legacy support
6. **Three Marketplaces**: V1 (legacy), V2 (primary + offers/auctions), Open Market (external NFTs)
7. **V1/V2 Listing Detection**: Check `owner_address` against marketplace contract addresses:
   ```typescript
   const isV1 = owner?.toLowerCase() === '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473'.toLowerCase();
   const isV2 = owner?.toLowerCase() === '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140'.toLowerCase();
   ```
8. **Supabase RLS Silent Failures**: UPDATE returns 200 OK but empty data when blocked:
   ```typescript
   const { data } = await supabase.from('table').update({...}).eq('id', id).select();
   if (!data?.length) console.warn('RLS may have blocked update');
   ```
9. **Admin Systems**: Two separate verification flows - `CollectionVerificationManager.tsx` (Factory) vs `VerificationRequestsAdmin.tsx` (Open Market)
10. **Treasury**: `TreasuryManager.tsx` handles withdrawals from all 5 contracts

## Testing & Debugging

### Diagnostic Scripts (root directory)
```powershell
node test-stats-helper.mjs      # Contract integration
node check-db-data.mjs          # Database integrity
node check-activities.mjs       # Activity tracking
node check-table-schema.mjs     # Verify DB columns exist before UPDATE
```

### Diagnostic Pages
- `/omp-test` - Open Marketplace testing (3 tabs)

### Debug Data Sources
```typescript
const { dataSource } = useWalletNFTsHybrid(address);
// 'indexeddb' ⚡ | 'supabase' 🌐 | 'blockchain' ⛓️
```

## File Structure

```
src/
├── config/        # Contract addresses, ABIs (EDIT AFTER DEPLOYS)
├── hooks/         # 90+ React Query + Wagmi hooks
├── components/    # Feature-organized (marketplace/, nft/, collections/)
│   └── ui/        # shadcn components (don't modify directly)
├── services/      # IPFS, external APIs
├── integrations/  # Supabase client + types
├── database/      # IndexedDB cache utilities
└── lib/           # Utilities (cn(), etc.)

contracts/           # Solidity source (V1 + V2 factories, V2 marketplace, OpenMarket)
scripts/             # Deployment scripts
supabase/migrations/ # SQL schema (search, don't browse)
supabase/functions/  # Edge functions
*.mjs                # Diagnostic scripts
```

## Quick Reference

| Need | Location |
|------|----------|
| Contract addresses/ABIs | `src/config/contracts.ts` |
| Similar hook exists? | Search `src/hooks/use*.ts` |
| Component patterns | `src/components/[feature]/` |
| Database schema | `supabase/migrations/*.sql` |
| Indexer API docs | `INDEXER_API_ENHANCEMENT_SPEC.md` |
| Caching architecture | `CACHING_SYSTEM.md` |
| RLS issues | Add `.select()` to UPDATE queries |
