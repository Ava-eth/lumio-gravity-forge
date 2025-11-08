# NFT Collection Discovery System - Complete Implementation

## ✅ What We Built

A comprehensive **5-strategy system** to discover and index all ERC721/ERC1155 NFT collections on Gravity chain (not just Lumio-created ones) for the Open Market.

---

## 🎯 Discovery Strategies

### 1️⃣ **Block Scanner** (`scripts/chain-indexer/index.ts`)
**What it does:** Scans historical blockchain data for contract creation transactions

**How it works:**
- Fetches blocks with full transaction data
- Identifies contract deployments (tx with `to: null`)
- Calls `supportsInterface(0x80ac58cd)` for ERC721
- Calls `supportsInterface(0xd9b67a26)` for ERC1155
- Upserts to `public_contracts` table

**Run it:**
```bash
pnpm dlx ts-node scripts/chain-indexer/index.ts
```

**Best for:** Initial historical sync, discovering old collections

---

### 2️⃣ **Wallet Scanner** (`scripts/chain-indexer/wallet-scanner.ts`)
**What it does:** Scans user wallets for NFT holdings and extracts collection addresses

**How it works:**
- Queries `eth_getLogs` for Transfer events where user is recipient
- Extracts unique `log.address` (collection contract)
- Detects standard via ERC165
- Records in database with metadata `discoveredVia: 'wallet-scan'`

**Run it:**
```bash
# Scan specific wallet
pnpm dlx ts-node scripts/chain-indexer/wallet-scanner.ts 0xYourAddress

# Scan all users from database
pnpm dlx ts-node scripts/chain-indexer/wallet-scanner.ts all
```

**Best for:** Discovering collections owned by your users, community-driven discovery

---

### 3️⃣ **Real-time Event Listener** (`scripts/chain-indexer/event-listener.ts`)
**What it does:** Continuously monitors new blocks for Transfer events

**How it works:**
- Polls for new blocks every 12 seconds (Gravity block time)
- Fetches all Transfer events from new blocks
- Extracts collection addresses from event logs
- Auto-discovers collections as they're traded in real-time

**Run it:**
```bash
pnpm dlx ts-node scripts/chain-indexer/event-listener.ts
# Runs as daemon - Press Ctrl+C to stop
```

**Best for:** Keeping index up-to-date, discovering newly launched collections immediately

**Production deployment:**
```bash
# Using PM2
pm2 start scripts/chain-indexer/event-listener.ts --name gravity-listener
pm2 save
```

---

### 4️⃣ **User Wallet Cron** (`supabase/functions/scan-user-wallets/`)
**What it does:** Supabase Edge Function that scans all users periodically

**How it works:**
- Scheduled cron job (configurable interval)
- Fetches all user wallet addresses from `users` table
- Scans each wallet for NFTs (last 100k blocks)
- Upserts discovered collections to database
- Serverless, scales automatically

**Deploy it:**
```bash
supabase functions deploy scan-user-wallets
```

**Configure schedule** in `supabase/config.toml`:
```toml
[functions.scan-user-wallets]
verify_jwt = false

[functions.scan-user-wallets.schedule]
schedule = "0 */6 * * *"  # Every 6 hours
```

**Best for:** Production, automated periodic scanning, no infrastructure management

---

### 5️⃣ **UI Wallet Scan Button** (`src/components/marketplace/WalletScanButton.tsx`)
**What it does:** Let users scan their own wallets directly from the UI

**How it works:**
- User clicks "Scan My Wallet" button on Open Market page
- Fetches Transfer events for connected wallet
- Displays progress and results in real-time
- Shows: collections found, new collections added

**Location:** Open Market Test page → "Contribute to Discovery" card

**Best for:** User engagement, community participation, immediate discovery

---

## 📊 Progress Display (`src/components/marketplace/IndexerProgress.tsx`)

**Real-time stats showing:**
- ✅ Blocks scanned vs total blocks (progress bar)
- ✅ Total contracts discovered
- ✅ Breakdown: ERC721 vs ERC1155
- ✅ Last sync timestamp
- ✅ Blocks behind (if any)

**Auto-refreshes every 5 seconds**

---

## 🗄️ Database Schema

**Table:** `public_contracts`

```sql
CREATE TABLE public_contracts (
  id UUID PRIMARY KEY,
  contract_address TEXT UNIQUE NOT NULL,
  contract_type TEXT NOT NULL CHECK (contract_type IN ('ERC721', 'ERC1155')),
  contract_name TEXT,
  contract_symbol TEXT,
  total_supply BIGINT,
  owner_count INTEGER,
  is_verified BOOLEAN DEFAULT false,
  metadata JSONB DEFAULT '{}',
  first_seen_block BIGINT,
  last_synced_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);
```

**Indexes:**
- `contract_address` (unique lookup)
- `contract_type` (filter by standard)
- `is_verified` (verified collections)

---

## 🚀 Quick Start Guide

### Initial Historical Sync
```bash
# 1. Scan last 50k blocks for contract deployments
pnpm dlx ts-node scripts/chain-indexer/index.ts

# 2. Scan all existing users' wallets
pnpm dlx ts-node scripts/chain-indexer/wallet-scanner.ts all
```

### Production Deployment
```bash
# 1. Deploy Supabase cron for automated wallet scanning
supabase functions deploy scan-user-wallets

# 2. Run event listener as daemon
pm2 start scripts/chain-indexer/event-listener.ts --name gravity-listener
pm2 save

# 3. Configure cron schedule in supabase/config.toml
```

### User Contribution
- Users visit Open Market page
- Click "Scan My Wallet" button
- System discovers collections they own
- Results displayed in real-time

---

## 📈 Expected Results

**After initial sync:**
- Discovered all historical contract deployments from last 50k blocks
- Scanned all user wallets for NFT holdings
- Identified unique collection addresses

**Ongoing:**
- Event listener discovers new collections in real-time
- Cron job periodically scans new users' wallets
- Users contribute by scanning their own wallets
- Database grows organically with ecosystem

**Impact:**
- Open Market can list NFTs from ANY Gravity project
- Not limited to Lumio factory deployments
- True cross-platform marketplace
- Community-driven collection discovery

---

## 🎨 UI Features

### Open Market Test Page Shows:

1. **Indexer Progress Card**
   - Real-time block scanning progress
   - Total contracts discovered
   - ERC721/ERC1155 breakdown
   - Visual progress bar

2. **Wallet Scan Button**
   - Green "Contribute to Discovery" card
   - One-click wallet scanning
   - Shows results immediately
   - Contributes to ecosystem

3. **Testing Sections**
   - Wallet NFTs (all collections)
   - Active Listings
   - All Market Items

---

## 🔧 Technical Details

**RPC Used:** `https://rpc.gravity.xyz` (Gravity Alpha Mainnet)

**Event Signatures:**
- ERC721 Transfer: `0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef`
- ERC1155 TransferSingle: `0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62`
- ERC1155 TransferBatch: `0x4a39dc06d4c0dbc64b70af90fd698a233a518aa5d07e595d983b8c0526c8f7fb`

**Detection Method:** ERC165 `supportsInterface()`
- ERC721: `0x80ac58cd`
- ERC1155: `0xd9b67a26`

**Scan Range:** Last 100k blocks (configurable)

**Rate Limiting:** 1-2 second delays between wallet scans

---

## 🎯 Success Metrics

✅ **5 independent discovery strategies** implemented
✅ **Real-time progress** display in UI  
✅ **User-driven** contribution system  
✅ **Automated** cron job for periodic scanning  
✅ **Continuous** event listener for real-time discovery  
✅ **Historical** block scanner for old collections  
✅ **Scalable** serverless architecture  

---

## 🚦 Next Steps (Optional Enhancements)

1. **Metadata Enrichment**
   - Fetch `name()`, `symbol()`, `totalSupply()` from contracts
   - Download collection images/logos
   - Store in `public_contracts.metadata`

2. **Better Detection**
   - Fallback checks for contracts without ERC165
   - Try calling ERC721/ERC1155 functions directly
   - Heuristic-based detection

3. **Performance Optimization**
   - Add concurrency (parallel requests)
   - Implement exponential backoff for rate limits
   - Use indexed provider or archive node

4. **Analytics**
   - Track discovery rate over time
   - Show trending collections
   - Display most active collections

5. **Notifications**
   - Alert admins when new collections discovered
   - Discord/Telegram webhook integration
   - Weekly discovery report

---

## 📝 Files Created/Modified

**New Files:**
- `scripts/chain-indexer/index.ts` - Block scanner
- `scripts/chain-indexer/wallet-scanner.ts` - Wallet NFT scanner
- `scripts/chain-indexer/event-listener.ts` - Real-time listener
- `scripts/chain-indexer/README.md` - Comprehensive docs
- `supabase/functions/scan-user-wallets/index.ts` - Edge Function cron
- `src/components/marketplace/IndexerProgress.tsx` - Progress display
- `src/components/marketplace/WalletScanButton.tsx` - User scan button

**Modified Files:**
- `src/pages/OpenMarketTest.tsx` - Added progress + scan button

**Database:**
- `supabase/migrations/20251108140714_*.sql` - `public_contracts` table (already exists)

---

## ✨ Conclusion

You now have a **production-ready, multi-strategy NFT collection discovery system** that:
- Discovers collections from multiple sources
- Scales with your user base
- Runs automatically in the background
- Allows community participation
- Displays real-time progress

The Open Market can now list NFTs from **any project on Gravity chain**, not just Lumio collections! 🎉
