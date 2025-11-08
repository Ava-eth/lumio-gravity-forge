Chain Indexer
================

What this does
--------------
Multi-strategy NFT collection discovery system for Gravity chain that populates the `public_contracts` database with ERC721/ERC1155 contract addresses found across the ecosystem.

## Discovery Strategies

### 1. Block Scanner (`index.ts`)
Scans historical blocks for contract creation transactions, detects ERC721/ERC1155 via ERC165 supportsInterface.

**Usage:**
```bash
pnpm dlx ts-node scripts/chain-indexer/index.ts
```

### 2. Wallet Scanner (`wallet-scanner.ts`)
Scans wallet addresses for NFT holdings by querying Transfer events. Discovers collections owned by users.

**Usage:**
```bash
# Scan specific wallet
pnpm dlx ts-node scripts/chain-indexer/wallet-scanner.ts 0xYourWalletAddress

# Scan all users from database
pnpm dlx ts-node scripts/chain-indexer/wallet-scanner.ts all
```

### 3. Real-time Event Listener (`event-listener.ts`)
Continuously monitors new blocks for Transfer events, auto-discovers collections as they're traded.

**Usage:**
```bash
pnpm dlx ts-node scripts/chain-indexer/event-listener.ts
```

**Runs as daemon** - Press Ctrl+C to stop.

### 4. User Wallet Scan Cron (Supabase Edge Function)
Supabase Edge Function that can be scheduled as a cron job to periodically scan all user wallets.

**Location:** `supabase/functions/scan-user-wallets/`

**Deploy:**
```bash
supabase functions deploy scan-user-wallets
```

**Setup Cron:**
Add to `supabase/config.toml`:
```toml
[functions.scan-user-wallets]
verify_jwt = false

[functions.scan-user-wallets.schedule]
schedule = "0 */6 * * *"  # Every 6 hours
```

### 5. UI-triggered Scan
Users can scan their own wallets directly from the Open Market UI via the "Scan My Wallet" button.

**Location:** `src/components/marketplace/WalletScanButton.tsx`

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                   Discovery Sources                      │
├──────────────┬──────────────┬─────────────┬─────────────┤
│ Block Scanner│ Wallet Scanner│Event Listener│ User Scans │
└──────┬───────┴──────┬───────┴──────┬──────┴─────┬───────┘
       │              │               │            │
       └──────────────┴───────────────┴────────────┘
                      │
                      ▼
              ┌───────────────┐
              │  ERC165 Check │  ◄── Detect ERC721/ERC1155
              └───────┬───────┘
                      │
                      ▼
              ┌───────────────┐
              │   Supabase    │  ◄── Upsert to public_contracts
              │ public_contracts│
              └───────────────┘
                      │
                      ▼
              ┌───────────────┐
              │  Open Market  │  ◄── Display all collections
              │   Frontend    │
              └───────────────┘
```

Configuration & notes
---------------------
- All scripts use `gravityChain` RPC URL (`https://rpc.gravity.xyz`) via `viem`
- Uses existing `supabase` client from `src/integrations/supabase/client.ts`
- For production cron/edge functions, use Supabase service role key
- Wallet scanner queries last ~100k blocks by default (adjust `fromBlock` for different ranges)
- Event listener polls every 12 seconds (Gravity block time)

Deployment Strategies
---------------------

### Local Development
Run any script manually:
```bash
pnpm dlx ts-node scripts/chain-indexer/<script-name>.ts
```

### Production - Cron Jobs
1. **Supabase Edge Function Cron** (Recommended for wallet scanning)
   - Deploy to Supabase
   - Configure schedule in `config.toml`
   - Runs serverless, scales automatically

2. **PM2 Daemon** (For event listener)
   ```bash
   pm2 start scripts/chain-indexer/event-listener.ts --name gravity-listener
   pm2 save
   ```

3. **Systemd Service** (For long-running processes)
   Create `/etc/systemd/system/gravity-indexer.service`

### Production - Serverless
Convert scripts to Supabase Edge Functions or AWS Lambda for event-driven execution.

Next steps
----------
- Add more robust detection (try calling `name()`, `symbol()`, `totalSupply()`)
- Add concurrency (parallel receipts) and retry/backoff for RPC rate limits
- Store indexer state in dedicated `indexer_checkpoints` table
- Add webhook notifications when new collections are discovered
- Implement collection metadata enrichment (fetch name, symbol, images)
