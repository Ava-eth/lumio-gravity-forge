# NFT Data Sources on Gravity Chain

## Overview
This document tracks how NFT contract data is loaded and displayed in the Lumio Gravity Forge marketplace.

## 🚀 Current Implementation (Nov 2025)

### **NEW: NFT Indexer API** ⭐ RECOMMENDED
- **Status**: ✅ **Active and Integrated**
- **Base URL**: `https://web-production-1b98e.up.railway.app/api/v1`
- **Coverage**: All Gravity Chain NFTs (90K+ NFTs, 985+ collections)
- **Performance**: <1 second response time
- **Rate Limit**: 100 requests/minute
- **Used For**: Profile > Gravity Collectibles tab (external collections)

**Key Features**:
- ✅ Pre-indexed blockchain data (no scanning required)
- ✅ Bi-directional pagination with page jumping
- ✅ Real-time sync with blockchain
- ✅ Spam/invalid collection filtering
- ✅ Server-side caching

**Implementation Files**:
- Service: `src/services/nft-indexer.ts`
- Hook: `src/hooks/useWalletNFTsFromIndexer.ts`
- Component: `src/components/marketplace/WalletNFTsSection.tsx` (updated)
- Docs: `/LUMIO_NFT_Indexer_API_Documentation.md`

**Usage**:
```typescript
import { useWalletNFTsFromIndexer } from '@/hooks/useWalletNFTsFromIndexer';

const { nfts, loading, loadNextPage, refreshData } = 
  useWalletNFTsFromIndexer(walletAddress);
```

---

## Legacy Data Sources

### 1. Hardcoded Contract List (DEPRECATED)
- **File**: `src/hooks/useWalletNFTsPaginated.ts`
- **Status**: ⚠️ **Deprecated** (replaced by indexer)
- **Method**: 434 hardcoded contract addresses
- **Performance**: 30-60 seconds per wallet scan
- **Limitation**: Only forward pagination, fixed contract list

### 2. Blockchain Direct Reads
- **Used For**: Lumio Factory collections (main marketplace)
- **Method**: Direct contract calls via Wagmi
- **Performance**: Fast for known collections
- **Used In**: Main marketplace, collections page, profile overview

---

## Data Source Investigation

### OKX Explorer (web3.okx.com)
**URL**: https://web3.okx.com/explorer/gravity-alpha/token-list/nft

**How it works**:
1. **Server-Side Rendered (SSR)**: The page uses Next.js SSR with embedded JSON data
2. **Pagination**: Uses offset/limit pattern
   - Default: `limit: 20, offset: 0`
   - Total NFT contracts: 436 (as of Nov 8, 2025)
3. **Sorting**: By transfer volume (24h) by default
4. **Data embedded in HTML**: JSON data is injected into `<script id="appState">` tag

**API Endpoint (Not Public)**:
```
Internal endpoint (not accessible externally)
Data structure: {
  "tokenContractAddress": "0x...",
  "name": "Collection Name",
  "symbol": "SYM",
  "logoUrl": "https://...",
  "tokenType": "ERC721" | "ERC1155",
  "txCount24h": number,
  "activeIdNum": number,
  "holderAddressCount": number,
  "firstOnlineTime": timestamp
}
```

**Key Collections Discovered**:

### Galxe NFT Collections (8 contracts)
1. **Galxe - OAT**: `0xcbe29f1a6685a90f68552988898baebb59ea4374`
   - 3,952,812 NFTs
   - 513,431 holders
   - Most popular collection

2. **Galxe Web3 Score**: `0xf6b77432899d5c9c988c46742b2af9eb34352be3`
   - 500,630 NFTs
   - 500,623 holders

3. **Galxe - Horizons**: `0x7b64d4cc248fd06b95899a9b74c3ec27cb2d94c0`
   - 22,510 NFTs (from contract query)
   - First minted: Block 33,559,713

4. **Galxe - Genesis of Gravity Stargate Finance**: `0xca87f1f30fe4636b885401b301256cccf5912516`
   - 66,889 NFTs
   - 66,887 holders

5. **Galxe - Genesis of Gravity Jumper**: `0x509badc4abe2d2e442d5c258123b55c7fc27481d`
   - 6,023 NFTs

6. **Galxe - Mission Web 3**: `0xfeeac5b657ad731d90d13dcd8f300607e6314433`
   - 5,862 NFTs
   - 4,493 holders

7. **Galxe Art Campaign: Diaspora Dreamscape #8**: `0xf61e4ccc7220073e197a4d75dd96f9c9ea23ee32`
   - 3,301 NFTs

8. **Galxe - Genesis of Gravity Aspect Build Key**: `0xefd9010fc626fc47fc8f291dcda7b2f486a59d6d`
   - 1,772 NFTs

### Other Popular Collections
- **NomisScore**: `0x46874edd92d5a33216fe2e151759ead76ff43747` (6,467 NFTs)
- **Payment Id by SPACE ID**: `0xed4ee325b1bbf7d7dd3fcf13ab2a61dfdbb71050` (3,099 NFTs)
- **Merkly Hyperlane NFT**: `0xafa5f9313f1f2b599173f24807a882f498be118c` (1,920 NFTs)
- **NFTs2Me Owners**: `0x00000000001594c61dd8a6804da9ab58ed2483ce` (1,110 NFTs)

## Our Implementation

### How We Load NFTs

#### 1. Known Contracts List (`KNOWN_GRAVITY_CONTRACTS`)
**Location**: `src/hooks/useWalletAllNFTs.ts`

**Strategy**: Two-step discovery
- **Step 1**: Check known popular contracts directly via `balanceOf(address)`
  - Works for NFTs of any age
  - Instant discovery for popular collections
  - Currently tracking 18 contracts

- **Step 2**: Scan recent blocks for Transfer events
  - Finds new/unknown NFT contracts
  - Scans from block 0 (with fallback to last 2M blocks if RPC fails)
  - Catches recently minted NFTs not in known list

**Current Known Contracts** (18 total):
```typescript
const KNOWN_GRAVITY_CONTRACTS: `0x${string}`[] = [
  // 8 Galxe collections
  '0xcbe29f1a6685a90f68552988898baebb59ea4374', // Galxe - OAT
  '0xf6b77432899d5c9c988c46742b2af9eb34352be3', // Galxe Web3 Score
  '0x7b64d4cc248fd06b95899a9b74c3ec27cb2d94c0', // Galxe - Horizons
  '0xca87f1f30fe4636b885401b301256cccf5912516', // Galxe - Stargate
  '0x509badc4abe2d2e442d5c258123b55c7fc27481d', // Galxe - Jumper
  '0xfeeac5b657ad731d90d13dcd8f300607e6314433', // Galxe - Mission Web 3
  '0xf61e4ccc7220073e197a4d75dd96f9c9ea23ee32', // Galxe Art Campaign
  '0xefd9010fc626fc47fc8f291dcda7b2f486a59d6d', // Galxe - Aspect Key
  
  // 10 other popular collections
  '0x474e8e9f3ca66ebd6338f70482a32f212d27efba', // The HI's
  '0x7a6d4b0fdc6613f419233fd8a2181fd56700bc3e', // Lumio
  '0x0db8e3fce764f45e828ef9eb47ac76d6b456a214', // Lumio Collection
  '0x4fa716c2bf5eb2ed2464f5cde11cee9ebf77f694', // Number
  '0x529e680ed9042765d1d3b306934193b7c6e8a924', // fresh collection
  '0x74316de712d9db0eb8c2f247ff7689154def6c7b', // The Shard
  '0x46874edd92d5a33216fe2e151759ead76ff43747', // NomisScore
  '0xed4ee325b1bbf7d7dd3fcf13ab2a61dfdbb71050', // Payment ID
  '0xafa5f9313f1f2b599173f24807a882f498be118c', // Merkly
  '0x00000000001594c61dd8a6804da9ab58ed2483ce', // NFTs2Me Owners
];
```

#### 2. Pagination System
**Location**: `src/components/marketplace/WalletNFTsSection.tsx`

**Configuration**:
- **Items per page**: 12 NFTs (3x4 grid on desktop)
- **Loading strategy**: Loads all NFTs first, then paginates in memory
- **Benefits**:
  - Instant pagination (no additional blockchain queries)
  - Smooth user experience
  - Preserves NFT metadata across page changes

**Features**:
- Previous/Next buttons
- Page number buttons with ellipsis for large collections
- Shows current page and total pages
- Auto-scroll to top when changing pages
- Responsive grid layout

### Metadata Fetching

**Process**:
1. Get contract address and token ID from events
2. Call `ownerOf(tokenId)` to verify current ownership
3. Call `name()` to get collection name
4. Call `tokenURI(tokenId)` to get metadata URI
5. Fetch metadata JSON from IPFS/HTTP
6. Parse and display image, name, description

**Fallbacks**:
- If `tokenURI` fails: Show placeholder image
- If metadata JSON fetch fails: Show contract address + token ID
- If image URL fails: Show "No Image" placeholder

## RPC Endpoints

**Primary**: https://rpc.gravity.xyz
**Explorer**: https://explorer.gravity.xyz

## Alternative Data Sources (Not Yet Implemented)

### 1. Gravity Chain Indexer
- **Status**: Not found/not public
- **Would provide**: Pre-indexed NFT data, metadata, collections

### 2. The Graph
- **Status**: Not deployed for Gravity yet
- **Would provide**: GraphQL queries for NFT data

### 3. Alchemy/Moralis
- **Status**: Gravity not supported
- **Would provide**: getNFTs API, metadata normalization

### 4. Manual Collection Registry
- **Status**: Could implement
- **Would provide**: Curated list of verified collections
- **Implementation**: 
  - Admin panel to add contracts
  - Store in Supabase
  - Display verified badge

## Performance Metrics

### Current Implementation (Nov 8, 2025)
- **Known contracts check**: ~1-2 seconds per contract (18 contracts = 18-36s)
- **Block scan**: 5-30 seconds depending on range
- **Total load time**: 25-60 seconds for first load
- **Subsequent loads**: Instant (cached in state)

### With Pagination
- **Initial display**: 12 NFTs shown immediately after loading
- **Page transitions**: Instant (already in memory)
- **Memory usage**: Reduced (only 12 images rendered at once)

## Future Improvements

1. **Implement Background Indexing**
   - Run NFT discovery in Web Worker
   - Progressive loading (show results as they come in)

2. **Add Caching Layer**
   - Store discovered NFTs in localStorage
   - Refresh in background

3. **Collection Metadata Service**
   - Fetch collection info from centralized DB
   - Reduce individual contract calls

4. **Optimistic UI**
   - Show known NFTs immediately
   - Scan for new ones in background

5. **Manual Contract Addition**
   - Allow users to paste contract address
   - Store in user's localStorage
   - Sync across devices via Supabase

## References

- OKX Explorer: https://web3.okx.com/explorer/gravity-alpha/token-list/nft
- Gravity Explorer: https://explorer.gravity.xyz
- ERC721 Standard: https://eips.ethereum.org/EIPS/eip-721
- ERC1155 Standard: https://eips.ethereum.org/EIPS/eip-1155
