# Open Marketplace Public Contracts Integration - Testing Guide

## Overview
The Open Marketplace now displays NFTs from the `public_contracts` table instead of doing realtime blockchain scanning. This provides better performance and allows users to discover and list NFTs from across the Gravity ecosystem.

## How It Works

### Flow Diagram
```
┌─────────────────────────────────────────────────────────────────┐
│                    Open Marketplace Flow                         │
└─────────────────────────────────────────────────────────────────┘

1. User Connects Wallet
   └─> Auto-scan (background) ──┐
                                 │
2. User Clicks "Scan My Wallet"  │
   └─> Manual scan ──────────────┤
                                 ▼
3. Collections Added to DB       
   └─> public_contracts table    
                                 
4. View NFTs Tab                 
   └─> Query public_contracts ───┐
   └─> For each contract:        │
       - Get owned token IDs     │
       - Verify ownership        │
       - Fetch metadata          │
       - Display in grid         ▼
                                 
5. List NFT for Sale             
   └─> Click "List" button       
   └─> Set price & create listing
```

## Components

### 1. **WalletScanButton** (Manual Scanning)
**Location**: Top of Open Market Test page  
**Function**: User-triggered wallet scan  
**Features**:
- ✅ Scans last 10,000 blocks
- ✅ Detects ERC721 & ERC1155 collections
- ✅ Shows results (total found vs new added)
- ✅ Updates public_contracts table

**Test**:
```
1. Go to Open Market Test page
2. Connect wallet
3. Click "Scan My Wallet" button
4. Wait ~5 seconds
5. See results card showing:
   - Collections found: X
   - New collections added: Y
```

### 2. **Auto-Scan** (Background on Connect)
**Location**: WalletProvider.tsx  
**Function**: Automatic scan when wallet connects  
**Features**:
- ✅ Runs in background (non-blocking)
- ✅ Scans last 20,000 blocks
- ✅ Triggers once per wallet session
- ✅ Silent operation (check console logs)

**Test**:
```
1. Open browser console (F12)
2. Connect wallet for first time
3. Look for console log:
   "🔍 Background scan started for: 0x..."
4. Wait ~10 seconds
5. See completion log:
   "✅ Scan complete: X collections indexed"
```

### 3. **usePublicContractsNFTs Hook**
**Location**: src/hooks/usePublicContractsNFTs.ts  
**Function**: Fetches NFTs from indexed collections  
**Process**:
1. Query all contracts from `public_contracts` table
2. For each contract, scan Transfer events (last 20K blocks)
3. Find token IDs sent TO the connected wallet
4. Verify ownership with balanceOf/ownerOf calls
5. Fetch metadata from tokenURI/uri
6. Return array of owned NFTs

**Features**:
- ✅ Progress tracking (X/Y collections checked)
- ✅ Ownership verification
- ✅ IPFS gateway handling
- ✅ Metadata caching
- ✅ Error resilience

### 4. **WalletNFTsSection** (Display)
**Location**: src/components/marketplace/WalletNFTsSection.tsx  
**Function**: Displays owned NFTs in grid  
**Features**:
- ✅ Loading skeletons
- ✅ Progress indicator
- ✅ NFT cards with images
- ✅ "List" and "Auction" buttons
- ✅ Empty state with helpful message

**Test**:
```
1. After scanning, go to "Wallet NFTs" tab
2. See progress: "Checking indexed collections..."
3. Watch as NFTs appear in grid
4. Each card shows:
   - NFT image
   - Name & token ID
   - Collection address
   - ERC721/ERC1155 badge
   - List & Auction buttons
```

## Database Schema

### public_contracts Table
```sql
CREATE TABLE public_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_address text UNIQUE NOT NULL,
  contract_type text,
  metadata jsonb,
  first_seen_block bigint,
  created_at timestamp DEFAULT now()
);
```

### Metadata Structure
```json
{
  "discoveredVia": "user-wallet-scan" | "auto-signup-scan" | "batch-scan",
  "walletAddress": "0x...",
  "timestamp": "2024-11-08T10:30:00Z"
}
```

## Testing Checklist

### Initial Setup
- [ ] Database has at least 1 contract in `public_contracts`
- [ ] Connected wallet owns at least 1 NFT
- [ ] Open Market Test page loads without errors

### Scan Functionality
- [ ] **Manual Scan**: Click button → see loading → see results
- [ ] **Auto Scan**: Connect wallet → check console → see background scan
- [ ] **Database Updated**: Check Supabase → see new entries in `public_contracts`
- [ ] **No Duplicates**: Scan twice → collection count doesn't double

### NFT Display
- [ ] **Loading State**: Shows skeletons while fetching
- [ ] **Progress Indicator**: Shows "X/Y collections checked"
- [ ] **NFT Grid**: NFTs appear with images and metadata
- [ ] **Empty State**: If no NFTs, shows helpful message
- [ ] **Collection Info**: Each NFT shows collection name and address

### Marketplace Integration
- [ ] **List Button**: Visible and enabled for owned NFTs
- [ ] **Auction Button**: Visible and enabled for owned NFTs
- [ ] **Ownership Verified**: Only owned NFTs appear (not sold/transferred ones)
- [ ] **Balance Display**: ERC1155 shows quantity badge

## Common Issues & Solutions

### Issue: Scan button not visible
**Solution**: Check that WalletScanButton is imported and rendered in OpenMarketTest.tsx  
**Location**: Lines 51-53

### Issue: No NFTs showing after scan
**Causes**:
1. Collections added to DB but wallet doesn't own tokens
2. Ownership verification failing
3. Metadata fetch timeout

**Debug**:
```javascript
// Check browser console for:
- "Found X contracts in database"
- "Found Y tokens in [Collection] for wallet"
- Any error messages

// Check Supabase:
- Query public_contracts table
- Verify contract_address entries exist
```

### Issue: "No NFTs found in indexed collections"
**Causes**:
1. No contracts in public_contracts table
2. Wallet doesn't own any NFTs from indexed collections
3. NFTs were transferred/sold

**Solution**:
1. Click "Scan My Wallet" to index collections
2. Verify wallet actually owns NFTs on Gravity chain
3. Check token ownership on blockchain explorer

### Issue: Slow loading
**Causes**:
1. Many contracts in database
2. RPC rate limiting
3. Metadata fetch timeout

**Solutions**:
- Reduce scan range (currently 20K blocks)
- Add caching for metadata
- Implement pagination for large collections

## Performance Metrics

### Expected Times
| Operation | Duration | Notes |
|-----------|----------|-------|
| Manual scan (10K blocks) | ~5 seconds | Depends on wallet activity |
| Auto scan (20K blocks) | ~10 seconds | Background, non-blocking |
| NFT fetch (50 contracts) | ~15 seconds | Varies by metadata sources |
| Ownership verification | ~1 second per NFT | Blockchain read calls |

### Optimization Tips
- ✅ Scans run in chunks (2K blocks each)
- ✅ 100ms delays between chunks (avoid rate limit)
- ✅ Metadata fetches with 5s timeout
- ✅ Progress updates every 3 NFTs
- ✅ Early ownership verification (skip if not owned)

## API Calls

### Blockchain (via RPC)
```javascript
// Event queries (per chunk)
publicClient.getLogs({
  fromBlock, toBlock,
  event: { /* ERC721/ERC1155 Transfer ABI */ },
  args: { to: walletAddress }
})

// Ownership verification
publicClient.readContract({
  address: contractAddress,
  abi: ERC721_ABI,
  functionName: 'ownerOf',
  args: [tokenId]
})

// Metadata fetch
publicClient.readContract({
  address: contractAddress,
  abi: ERC721_ABI,
  functionName: 'tokenURI',
  args: [tokenId]
})
```

### Supabase (Database)
```javascript
// Query indexed contracts
await supabase
  .from('public_contracts')
  .select('contract_address, contract_type, metadata')

// Upsert discovered collection
await supabase
  .from('public_contracts')
  .upsert({
    contract_address: addr,
    contract_type: 'ERC721',
    metadata: { /* ... */ }
  }, { onConflict: 'contract_address' })
```

## Next Steps

### Enhancements
1. **Caching**: Store metadata in Supabase to avoid repeat fetches
2. **Pagination**: Load NFTs in batches for better UX
3. **Filtering**: Add collection/type filters
4. **Sorting**: Sort by recent, name, collection
5. **Batch Scanner**: Run batch-user-scanner.mjs to index existing users

### Production Readiness
- [ ] Test with wallets that own 100+ NFTs
- [ ] Verify RPC rate limit handling
- [ ] Monitor Supabase query performance
- [ ] Add error tracking (Sentry/LogRocket)
- [ ] Implement retry logic for failed metadata fetches

## Support

### Debug Commands
```bash
# Check database contracts
node scripts/chain-indexer/simple-indexer.mjs check

# Scan specific wallet manually
node scripts/chain-indexer/simple-indexer.mjs scan 0x1234...

# Batch scan all existing users
node scripts/chain-indexer/batch-user-scanner.mjs
```

### Useful Queries
```sql
-- Check total indexed contracts
SELECT COUNT(*) FROM public_contracts;

-- See recent additions
SELECT contract_address, created_at 
FROM public_contracts 
ORDER BY created_at DESC 
LIMIT 10;

-- Check discovery sources
SELECT 
  metadata->>'discoveredVia' as source,
  COUNT(*) 
FROM public_contracts 
GROUP BY source;
```

## Conclusion

The Open Marketplace now uses a hybrid approach:
1. **Discovery**: Scan wallets to find collections → index to DB
2. **Display**: Query DB for collections → fetch owned tokens → show in UI
3. **Listing**: Users can list any NFT from indexed collections

This approach combines:
- ✅ Better performance (DB query vs full blockchain scan)
- ✅ Ecosystem-wide coverage (not just Lumio contracts)
- ✅ User contribution (anyone can index their collections)
- ✅ Real ownership verification (always check on-chain)

**Ready to test!** 🚀
