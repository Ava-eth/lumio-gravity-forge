## Architecture Overview

**LUMIO NFT Marketplace** - Full-stack Web3 app on Gravity Chain (id: 1625)

- **Frontend**: Vite + React + TypeScript + shadcn-ui + Tailwind CSS
- **Smart Contracts**: Solidity 0.8.21 with Hardhat 3.x (NO Hardhat Toolbox - import plugins individually)
- **Web3**: Wagmi v2 + Viem for blockchain interactions
- **Backend**: Supabase (auth, database, edge functions)
- **Storage**: IPFS via Pinata (metadata & assets)

### Key Smart Contracts (Gravity Mainnet)

1. **NFTCollectionFactory** (`0xB1d1143d1b693b348c3b60936b27F4B24D68D131`) - Deploy ERC721 collections with royalties
2. **TheOpenMarket** (`0x8Aa4264b11dDceb272DE50CE5792D3B299845184`) - Marketplace for listings & auctions
3. **CollectionStatsHelper** (`0x59fa25258B7b45F6aE320a33c9E421A81EeD5444`) - Aggregates stats from Factory + both marketplaces (reduces RPC calls)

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

All hooks follow this structure - check `src/hooks/use*.ts` for examples:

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
```

**Key conventions:**
- Hooks invalidate React Query cache with `queryClient.invalidateQueries({ queryKey: ['namespace'] })`
- Event listeners auto-refresh data using `useWatchContractEvent` (see `useCollectionStatsHelper.ts`)
- Cache keys match pattern: `['feature-name', address/id]`

### Component Styling Pattern

Uses `cn()` utility (tailwind-merge + clsx) for conditional classes:

```typescript
import { cn } from "@/lib/utils";

<div className={cn("base-classes", condition && "conditional-classes", className)} />
```

shadcn components are in `src/components/ui/` - extend, don't modify them directly.

## Developer Workflows

### Frontend Development

```powershell
npm i                    # Install dependencies
npm run dev             # Dev server (http://localhost:5173)
npm run build           # Production build
npm run build:dev       # Development mode build
npm run lint            # ESLint check
```

### Smart Contract Development

**Important:** Hardhat 3.x requires `viaIR: true` in `hardhat.config.ts` to avoid "stack too deep" errors in complex contracts.

```powershell
npx hardhat compile                                              # Compile contracts
npx hardhat compile --force                                      # Force recompile (use if stuck)
$env:PRIVATE_KEY="0x..."; npx hardhat run scripts/deploy.ts --network gravity  # Deploy to Gravity
npx hardhat run scripts/deploy-stats-helper.ts --network gravity              # Deploy helper
```

**After deployment:**
1. Copy contract address from console output
2. Update `src/config/contracts.ts` with new address
3. Update ABI if contract interface changed (copy from `artifacts/contracts/`)

### Supabase Workflows

Database schema in `supabase/migrations/*.sql` (100+ migrations - use semantic search to find tables).

```powershell
# Migrations auto-applied via Supabase dashboard
# Local dev: Install Supabase CLI and run `supabase start`
```

Key tables: `users`, `collections`, `nfts`, `marketplace_items`, `activities`, `floor_price_cache`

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
2. **PowerShell env vars**: Use `$env:VAR="value"` not `VAR=value` (Windows)
3. **ABI Type Safety**: Always export ABIs `as const` or Wagmi loses type inference
4. **Stack Too Deep**: Enable `viaIR: true` in Hardhat config for complex contracts
5. **Event Decoding**: Use `decodeEventLog` from Viem to parse transaction receipts (see `useNFTCollectionFactory.ts:40`)
6. **React Query Keys**: Match existing patterns - check `src/hooks/` for conventions before creating new keys

## File Structure Quick Reference

```
src/
├── config/           # Contract addresses, ABIs, Wagmi config (EDIT AFTER DEPLOYS)
├── hooks/            # 70+ React Query + Wagmi hooks (use-*.ts pattern)
├── components/       # Feature-organized components (marketplace, nft, collections, etc.)
│   └── ui/          # shadcn components (accordion, button, dialog, etc.)
├── services/         # IPFS, external APIs
├── integrations/     # Supabase client + types
└── lib/             # Utilities (cn() for classnames)

contracts/           # Solidity source files
scripts/             # Deployment scripts (deploy.ts, deploy-factory.ts, etc.)
supabase/migrations/ # SQL schema (100+ files, use search to find tables)
```

## Examples

### Add New Contract Hook

1. Deploy contract, get address
2. Update `src/config/contracts.ts`:
   ```typescript
   export const MY_CONTRACT_CONFIG = {
     address: "0x...",
     abi: [...] as const,
   } as const;
   ```
3. Create hook `src/hooks/useMyContract.ts`:
   ```typescript
   import { useReadContract } from 'wagmi';
   import { MY_CONTRACT_CONFIG } from '@/config/contracts';
   
   export function useMyContractData() {
     return useReadContract({
       address: MY_CONTRACT_CONFIG.address,
       abi: MY_CONTRACT_CONFIG.abi,
       functionName: 'getData',
       query: { refetchInterval: 15000 },
     });
   }
   ```

### Query Supabase in Hook

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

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

## Need Help?

- **Contract addresses?** → `src/config/contracts.ts`
- **Existing hook?** → Search `src/hooks/use*.ts`
- **Component pattern?** → Look in `src/components/[feature]/`
- **Database schema?** → Search `supabase/migrations/*.sql`
- **Deploy errors?** → Check `viaIR: true` in `hardhat.config.ts`
