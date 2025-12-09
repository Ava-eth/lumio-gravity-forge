## Architecture Overview

**LUMIO NFT Marketplace** - Full-stack Web3 app on Gravity Chain (id: 1625)

- **Frontend**: Vite + React + TypeScript + shadcn-ui + Tailwind CSS
- **Smart Contracts**: Solidity 0.8.21 with Hardhat 3.x
- **Web3**: Wagmi v2 + Viem for blockchain interactions
- **Backend**: Supabase (auth, database, edge functions)
- **Storage**: IPFS via Pinata (metadata & assets)
- **Indexer API**: Cloudflare Worker at `https://lumio-nft-api.possibleorieke.workers.dev/v1`

### Key Smart Contracts (Gravity Mainnet)

**Factories (V1 + V2 run side-by-side):**
| Contract | Address | Purpose |
|----------|---------|---------|
| Factory V1 (Legacy) | `0xB1d1143d1b693b348c3b60936b27F4B24D68D131` | Deprecated - existing collections still work |
| Factory V2 (Default) | `0xBB2ae18a5c1321B2952e8b0d80f927b9B5a67926` | New deployments - bulk whitelist, soulbound NFTs |

**Marketplaces (3 total - V1, V2, and Open Market):**
| Contract | Address | Purpose |
|----------|---------|---------|
| Marketplace V1 | `0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473` | Factory V1 collections only |
| Marketplace V2 | `0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140` | V1+V2 collections, offers, auctions, royalty splits |
| TheOpenMarket | `0x8Aa4264b11dDceb272DE50CE5792D3B299845184` | ANY Gravity NFT (external collections) |
| CollectionStatsHelper | `0x59fa25258B7b45F6aE320a33c9E421A81EeD5444` | Batch stats aggregation |

**⚠️ V1/V2 Interop:** Marketplace V2 supports BOTH V1 and V2 factory collections via `addFactory()`. V1 factory was added to V2 marketplace.

**Backwards Compatibility Aliases in `contracts.ts`:**
```typescript
NFT_COLLECTION_FACTORY_CONFIG = NFT_COLLECTION_FACTORY_V2_CONFIG  // Default for new code
MARKETPLACE_CONTRACT_ADDRESS = MARKETPLACE_V2_CONFIG.address      // Default marketplace
```

## Critical Patterns

### Contract Config (`src/config/contracts.ts`)

Single source of truth for addresses and ABIs. **ALWAYS update after deploying contracts.**

```typescript
// ABIs MUST use "as const" for type safety
export const NFT_COLLECTION_FACTORY_CONFIG = {
  address: "0xB1d...",
  abi: [...] as const,  // ← REQUIRED
} as const;
```

### Hook Pattern (90+ examples in `src/hooks/`)

```typescript
// Read: useReadContract + React Query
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

// Cache invalidation after write
if (isSuccess) queryClient.invalidateQueries({ queryKey: ['namespace', address] });
```

### Data Fetching Priority (Critical for Performance)

```
IndexedDB (0ms) → Indexer API (100ms) → Supabase (300ms) → Blockchain RPC (2000ms+)
```

```typescript
// ❌ SLOW: Direct blockchain calls
useReadContract({ address: c, functionName: 'balanceOf' });

// ✅ FAST: Use hybrid hook or indexer API
const { data, dataSource } = useWalletNFTsHybrid(address);
const { data: nfts } = useIndexerNFTs(walletAddress, page, limit);
```

See `useWalletNFTsHybrid.ts`, `useIndexerNFTs.ts`, `CACHING_SYSTEM.md`.

### Component Styling

```typescript
import { cn } from "@/lib/utils";
<div className={cn("base-classes", condition && "conditional", className)} />
```

shadcn components in `src/components/ui/` - extend, don't modify directly.

## Developer Workflows

### Frontend
```powershell
npm i; npm run dev    # Dev server at http://localhost:8080
npm run build         # Production build
npm run lint          # ESLint check
```

### Smart Contracts
```powershell
npx hardhat compile
$env:PRIVATE_KEY="0x..."; npx hardhat run scripts/deploy.ts --network gravity
```

**After deployment:** Update `src/config/contracts.ts` with new address and ABI from `artifacts/`.

### Supabase
- Schema: `supabase/migrations/*.sql` (168 files - use search)
- Key tables: `users`, `collections`, `nfts`, `marketplace_items`, `activities`
- Client: `src/integrations/supabase/client.ts`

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

### IPFS
```typescript
import { IPFSService } from '@/services/ipfs';
const result = await IPFSService.uploadFile(file);     // → { hash, url }
const metadata = await IPFSService.uploadMetadata(nft); // → IPFS hash
```

## Project-Specific Gotchas

1. **Wagmi v2**: Import from `wagmi/connectors`, not `@wagmi/connectors`
2. **ABI Type Safety**: Always export ABIs `as const` or Wagmi loses type inference
3. **Stack Too Deep**: `viaIR: true` already enabled in `hardhat.config.ts`
4. **Event Decoding**: Use `decodeEventLog` from Viem (see `useNFTCollectionFactory.ts:40`)
5. **V1/V2 Contract Selection**: Use `NFT_COLLECTION_FACTORY_V2_CONFIG` for new collections, `V1_CONFIG` only for legacy. Marketplace V2 handles both via `addFactory()`.
6. **Three Marketplaces**: V1 (legacy Factory collections), V2 (all Factory collections + offers/auctions), Open Market (external NFTs)
7. **V1/V2 Marketplace Detection**: When buying/delisting, check `nft_metadata.marketplace_contract` or `owner_address` to determine V1 vs V2:
   ```typescript
   // V1: owner_address = 0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473
   // V2: owner_address = 0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140
   const isV1Listing = nftData?.marketplace_contract?.toLowerCase() === MARKETPLACE_V1_CONTRACT_ADDRESS.toLowerCase()
     || nftData?.owner_address?.toLowerCase() === MARKETPLACE_V1_CONTRACT_ADDRESS.toLowerCase()
   ```
8. **Supabase RLS Silent Failures**: UPDATE returns 200 OK with empty array when blocked. Always add `.select()`:
   ```typescript
   const { data } = await supabase.from('table').update({...}).eq('id', id).select();
   if (data?.length === 0) console.log('RLS blocked update');
   ```
9. **Admin Verification**: Two separate systems - `CollectionVerificationManager.tsx` (Factory) vs `VerificationRequestsAdmin.tsx` (Open Market)
10. **Database Schema**: Verify columns exist with `node check-table-schema.mjs` before updating
11. **Treasury Management**: `TreasuryManager.tsx` handles withdrawals from all 5 contracts (Factory V1/V2, Marketplace V1/V2, Open Market)

## Testing & Debugging

### Diagnostic Scripts (root directory)
```powershell
node test-stats-helper.mjs      # Contract integration
node check-db-data.mjs          # Database integrity
node check-activities.mjs       # Activity tracking
```

### Diagnostic Pages
- `/omp-test` - Open Marketplace testing (3 tabs)
- `MarketplaceDiagnostics.tsx` - exists but needs route

### Debug Data Sources
```typescript
const { dataSource } = useWalletNFTsHybrid(address);
// 'indexeddb' ⚡ | 'indexer-api' 🌐 | 'supabase' | 'blockchain' 📊
```

### RLS Policy Debugging
```sql
SELECT policyname, cmd, qual FROM pg_policies WHERE tablename = 'your_table';
```

## File Structure

```
src/
├── config/        # Contract addresses, ABIs (EDIT AFTER DEPLOYS)
├── hooks/         # 90+ React Query + Wagmi hooks
├── components/    # Feature-organized (marketplace/, nft/, collections/)
│   └── ui/        # shadcn components
├── services/      # IPFS, external APIs
├── integrations/  # Supabase client + types
├── database/      # IndexedDB cache utilities
└── lib/           # Utilities (cn())

contracts/           # Solidity source (V1 + V2 factories, V2 marketplace, OpenMarket)
scripts/             # Deployment scripts
supabase/migrations/ # SQL schema (168 files)
*.mjs                # Diagnostic scripts
```

## Quick Help

| Need | Location |
|------|----------|
| Contract addresses/ABIs | `src/config/contracts.ts` |
| Similar hook exists? | Search `src/hooks/use*.ts` |
| Component patterns | `src/components/[feature]/` |
| Database schema | `supabase/migrations/*.sql` |
| Indexer API docs | `INDEXER_API_ENHANCEMENT_SPEC.md` |
| Caching architecture | `CACHING_SYSTEM.md` |
| RLS issues | Add `.select()` to UPDATE queries |
| V1/V2 contract configs | `NFT_COLLECTION_FACTORY_V1_CONFIG`, `V2_CONFIG`, `MARKETPLACE_V2_CONFIG` |
