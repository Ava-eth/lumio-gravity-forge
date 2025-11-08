# Batch User Scanner Usage Guide

## Overview
The batch-user-scanner scans ALL existing users' wallets comprehensively for NFT collections and indexes them to `public_contracts` table.

## Features
- ✅ Scans **100,000 blocks** of history (vs 20K on signup)
- ✅ Detects ERC721 Transfer events
- ✅ Detects ERC1155 TransferSingle events
- ✅ Detects ERC1155 TransferBatch events
- ✅ Respects RPC 2K block limit (auto-chunks)
- ✅ Progress tracking with time estimates
- ✅ 3-second delays between users (avoid rate limiting)
- ✅ Detailed statistics reporting

## How to Run

### Basic Usage
```bash
node scripts/chain-indexer/batch-user-scanner.mjs
```

This will:
1. Fetch all users from Supabase
2. Scan each wallet comprehensively (100K blocks)
3. Display real-time progress per user
4. Show summary statistics at the end

### What It Does
For each user wallet:
- Scans last 100,000 blocks in 2K chunks
- Looks for incoming NFT transfers (ERC721 + ERC1155)
- Extracts contract addresses
- Upserts to `public_contracts` table with metadata

### Progress Display
```
🔍 Scanning wallet for Alice (0x1234...)
Progress: 40/50 chunks (80.0%) | ⏱️  2.5s | 📦 Transfers: 127 | 🎨 Collections: 15
```

### Summary Stats
```
============================================
       BATCH SCAN COMPLETE
============================================
Total users:        25
Successfully:       23
Failed:             2
Total collections:  184
Total transfers:    1,247
Total time:         5m 32s
============================================
```

## When to Run
- **After launch**: Scan all existing users to populate database
- **Periodic**: Run weekly/monthly to catch newly acquired NFTs
- **Migration**: When adding new event types or increasing range

## Configuration
Edit `batch-user-scanner.mjs` to adjust:

```javascript
const SCAN_RANGE = 100000;  // Blocks to scan per wallet
const CHUNK_SIZE = 2000;    // RPC limit (don't change)
const DELAY_BETWEEN = 3000; // ms between users
```

## Error Handling
- ❌ Failed chunks: Logged but doesn't stop scan
- ❌ Failed users: Tracked in summary, others continue
- ❌ RPC errors: 3-second delay helps avoid rate limits

## Comparison with Auto-Scan

| Feature | Auto-Scan (Signup) | Batch Scanner |
|---------|-------------------|---------------|
| When | On wallet connect | Manual run |
| Range | 20K blocks | 100K blocks |
| Events | Transfer + TransferSingle | + TransferBatch |
| UI Impact | Background | None (script) |
| Purpose | Quick discovery | Comprehensive |

## Tips
- Run during low-traffic periods
- Monitor RPC rate limits
- Check Supabase logs for errors
- Increase `DELAY_BETWEEN` if hitting rate limits

## Database Schema
Collections are stored in `public_contracts`:
```sql
{
  contract_address: "0x...",
  contract_type: "ERC721",
  metadata: {
    discoveredVia: "batch-scan",
    walletAddress: "0x...",
    userName: "Alice",
    timestamp: "2024-01-15T10:30:00Z"
  },
  created_at: "2024-01-15T10:30:00Z"
}
```

## Troubleshooting

### "RPC rate limited"
- Increase `DELAY_BETWEEN` to 5000ms
- Add delays inside chunk loop
- Use different RPC endpoint

### "No users found"
- Check Supabase connection
- Verify `users` table has records
- Check environment variables

### "Slow performance"
- Normal: 100K blocks takes ~30s per user
- Reduce `SCAN_RANGE` if needed
- Run on server with better connection

## Next Steps
After running batch scanner:
1. Check `public_contracts` table count
2. Verify Open Market page shows collections
3. Review console logs for errors
4. Set up cron job for periodic scans
