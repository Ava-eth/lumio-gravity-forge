# Transfer Event Indexer Sync Implementation

## Overview
Successfully implemented automatic and manual syncing of ERC721 Transfer events to the external indexer API (https://lumio-nft-api.possibleorieke.workers.dev). This ensures NFT ownership data in the indexer's R2 database stays up-to-date with on-chain transfers.

## Features Implemented

### 1. **Auto-Sync (Real-time)**
- **Hook**: `useMarketplaceEventListener.ts`
- **Trigger**: Runs every 2 minutes alongside marketplace event polling
- **Scope**: All ERC721 Transfer events (any collection)
- **Skip**: Mint events (from zero address) are skipped
- **Default**: Enabled by default (`transferSyncEnabled: true`)
- **Stats Tracking**: Success, errors, and skipped events tracked in state

**How it works:**
1. Every 2 minutes, scans for Transfer events in the same block range as marketplace events
2. For each non-mint Transfer:
   - Calls `updateIndexerOwnership()` with collection, tokenId, from, to, txHash, blockNumber
   - Updates indexer's R2 database via POST to `/v1/update/transfer`
   - Tracks success/error stats in `transferSyncStats`
3. Stats visible in UI and logs to console

### 2. **Manual Backfill (Historical)**
- **Service**: `transfer-backfill-service.ts`
- **UI**: New "Transfer Event Indexer Sync" card on Marketplace Debug page
- **Scope**: Custom block ranges with optional collection filter
- **Features**:
  - Quick time range buttons (Last 24h, 7d, 30d)
  - Custom block range input
  - Optional collection address filter
  - Real-time progress tracking
  - Batch processing (1000 blocks per batch)
  - Rate limiting (500ms between batches, 100ms between API calls)

**How it works:**
1. User sets block range (manually or via quick buttons)
2. Optionally filter by collection address
3. Service fetches Transfer logs in batches
4. Filters out mint events
5. Batch updates indexer via `batchUpdateIndexer()`
6. Real-time progress updates in UI

### 3. **Indexer Transfer Service** (`indexer-transfer-service.ts`)
Core service for communicating with indexer API:

- **`updateIndexerOwnership(data, retries=3)`**
  - Single transfer update with retry logic
  - Exponential backoff for 500 errors
  - Skips retry for client errors (400-499)
  - Returns `{ success, message?, error?, data? }`

- **`batchUpdateIndexer(transfers, onProgress?)`**
  - Batch update for historical transfers
  - Progress callback with (completed, total, current)
  - Rate limiting (100ms between requests)
  - Returns `{ successful, failed, errors[] }`

- **`verifyIndexerOwnership(collection, tokenId)`**
  - Query indexer to verify current owner
  - Useful for debugging sync issues

## UI Components

### Marketplace Debug Page (`/debug` or wherever routed)
New "Transfer Event Indexer Sync" card with:

1. **Auto-Sync Toggle**
   - Switch to enable/disable real-time sync
   - Visual indicator (green checkmark when enabled)
   - Status text showing current state

2. **Sync Stats Display**
   - Success count (green)
   - Error count (red)
   - Skipped count (blue - mints)
   - Only shows when stats > 0

3. **Manual Backfill Section**
   - Quick range buttons (24h, 7d, 30d)
   - Custom block range inputs (From/To)
   - Optional collection filter
   - Start Backfill button with loading state
   - Real-time progress display:
     - Blocks processed / total
     - Transfers found
     - Synced count
     - Errors count
     - Current block number

## API Integration

### Endpoint: `POST /v1/update/transfer`
**Headers:**
```
Content-Type: application/json
Authorization: Bearer lumio_f90b03c3746595d88822c3d12d0bf32056b6fceca3dc9f9e1a4e955397926a4d
```

**Request Body:**
```json
{
  "collection": "0x74316de712d9db0eb8c2f247ff7689154def6c7b",
  "tokenId": "4",
  "from": "0x1234...",
  "to": "0x5678...",
  "txHash": "0xabc...",
  "blockNumber": 111565900
}
```

**Response (Success):**
```json
{
  "success": true,
  "message": "Ownership updated successfully",
  "data": {
    "collection": "0x74316de712d9db0eb8c2f247ff7689154def6c7b",
    "tokenId": "4",
    "from": "0x1234...",
    "to": "0x5678...",
    "updated_at": "2024-12-02T10:30:00Z"
  }
}
```

**Response (Error):**
```json
{
  "success": false,
  "error": "NFT not found in database"
}
```

## Configuration

### Environment Variables
**File**: `.env`
```env
VITE_INDEXER_API_KEY="lumio_f90b03c3746595d88822c3d12d0bf32056b6fceca3dc9f9e1a4e955397926a4d"
```

### Hook State
```typescript
interface IndexerState {
  lastProcessedBlock: bigint;
  isProcessing: boolean;
  transferSyncEnabled: boolean; // Toggle for auto-sync
  transferSyncStats?: { 
    success: number; 
    errors: number; 
    skipped: number; 
  };
}
```

### Hook Return Values
```typescript
const {
  lastProcessedBlock,
  isProcessing,
  transferSyncEnabled,
  transferSyncStats,
  setTransferSyncEnabled, // Function to toggle sync
} = useMarketplaceEventListener();
```

## Error Handling

### Auto-Sync
- Errors logged to console with `⚠️` prefix
- Error count tracked in `transferSyncStats.errors`
- Individual failures don't stop batch processing
- Retry logic: 3 attempts with exponential backoff for 500 errors

### Manual Backfill
- Errors collected in `errors[]` array with transfer details
- First 5 errors logged to console per batch
- Progress continues despite individual failures
- UI displays total error count in real-time

## Logging

### Console Logs
- `🔄 [TRANSFER SYNC]` - Auto-sync activity
- `📦 [BACKFILL]` - Manual backfill activity
- `✅` - Successful operations
- `❌` - Fatal errors
- `⚠️` - Warnings/skipped items

### UI Event Log
- All operations logged to MarketplaceListenerDebug event log
- Timestamps included
- Last 20 events displayed
- Includes progress updates, errors, and completion messages

## Performance Considerations

1. **Rate Limiting**
   - Auto-sync: Runs every 2 minutes (not on every block)
   - Backfill: 500ms delay between 1000-block batches
   - API calls: 100ms delay between individual updates

2. **Batch Size**
   - Default: 1000 blocks per batch
   - Adjustable via `batchSize` parameter
   - Balances API load vs. backfill speed

3. **Skip Mints**
   - Mint events (from zero address) skipped automatically
   - Reduces unnecessary API calls
   - Indexer may not have newly minted NFTs indexed yet

## Usage Examples

### Enable/Disable Auto-Sync
```typescript
// In component
const { setTransferSyncEnabled } = useMarketplaceEventListener();

// Disable auto-sync
setTransferSyncEnabled(false);

// Re-enable auto-sync
setTransferSyncEnabled(true);
```

### Manual Backfill (Last 24 hours)
1. Navigate to Marketplace Debug page
2. Click "Last 24h" button
3. (Optional) Enter collection address
4. Click "Start Backfill"
5. Watch real-time progress

### Manual Backfill (Custom Range)
1. Navigate to Marketplace Debug page
2. Enter From Block: `111000000`
3. Enter To Block: `111100000`
4. (Optional) Enter collection: `0x74316de712d9db0eb8c2f247ff7689154def6c7b`
5. Click "Start Backfill"
6. Monitor progress in card

### Verify Ownership
```typescript
import { verifyIndexerOwnership } from '@/services/indexer-transfer-service';

const result = await verifyIndexerOwnership(
  '0x74316de712d9db0eb8c2f247ff7689154def6c7b',
  '4'
);

if (result.success && result.data) {
  console.log('Current owner in indexer:', result.data.owner);
}
```

## Files Modified/Created

### Created
- ✅ `src/services/indexer-transfer-service.ts` - Core API integration
- ✅ `src/services/transfer-backfill-service.ts` - Historical backfill logic

### Modified
- ✅ `src/hooks/useMarketplaceEventListener.ts` - Added auto-sync logic
- ✅ `src/pages/MarketplaceListenerDebug.tsx` - Added UI components
- ✅ `.env` - Added `VITE_INDEXER_API_KEY`

## Testing Checklist

### Auto-Sync Testing
- [ ] Verify auto-sync runs every 2 minutes
- [ ] Check console logs for `🔄 [TRANSFER SYNC]` messages
- [ ] Confirm stats update in UI after Transfer events
- [ ] Toggle auto-sync off and verify it stops
- [ ] Re-enable and verify it resumes

### Manual Backfill Testing
- [ ] Test "Last 24h" quick button
- [ ] Test "Last 7d" quick button
- [ ] Test "Last 30d" quick button
- [ ] Test custom block range
- [ ] Test collection filter
- [ ] Verify progress updates in real-time
- [ ] Check event log shows backfill messages
- [ ] Test with invalid block range (from > to)
- [ ] Test with missing block inputs

### API Integration Testing
- [ ] Verify API key is loaded from env
- [ ] Test successful ownership update
- [ ] Test error handling (invalid collection, 404, etc.)
- [ ] Test retry logic for 500 errors
- [ ] Verify rate limiting works (no API overload)

### Error Scenarios
- [ ] Missing API key (should log error, not crash)
- [ ] Invalid collection address
- [ ] Network error during sync
- [ ] Indexer API returns 404 (NFT not found)
- [ ] Indexer API returns 500 (should retry)

## Next Steps

1. **Manual Database Trigger Disable** (REQUIRED)
   - Navigate to Supabase dashboard
   - SQL Editor → New query
   - Run SQL from `supabase/migrations/20251202_disable_duplicate_activity_triggers.sql`
   - This prevents 2-3 duplicate notifications per transaction

2. **Monitor Initial Sync**
   - Watch console logs for Transfer events
   - Check indexer API responses
   - Verify ownership updates in indexer database

3. **Optional: Backfill Historical Data**
   - Decide on time range (e.g., last 30 days)
   - Run backfill during low-traffic period
   - Monitor for errors
   - Verify ownership data accuracy

4. **Performance Tuning**
   - Adjust `POLL_INTERVAL` if needed (currently 2 minutes)
   - Adjust batch size if hitting rate limits
   - Consider adding retry queue for failed updates

## Troubleshooting

### Auto-Sync Not Running
- Check `transferSyncEnabled` is true
- Verify `useMarketplaceEventListener` hook is mounted
- Check browser console for errors
- Verify API key in .env

### Backfill Failing
- Check block range is valid (from < to)
- Verify API key is correct
- Check network connectivity
- Review console errors
- Check indexer API status

### Ownership Not Updating
- Verify Transfer event was actually emitted on-chain
- Check indexer has the NFT in database
- Use `verifyIndexerOwnership()` to check current state
- Review indexer API logs if accessible

### High Error Count
- Check API key validity
- Verify indexer API is operational
- Check for rate limiting (429 errors)
- Review specific error messages in console
- Consider reducing batch size or increasing delays

## Notes

- **Zero Address**: Mint events (from `0x0000...`) are intentionally skipped
- **Retry Logic**: Only 500 errors trigger retries; client errors (400-499) fail immediately
- **Distributed**: Auto-sync runs in each user's browser (no server needed)
- **Idempotent**: API should handle duplicate updates gracefully
- **Rate Limits**: Built-in delays prevent overwhelming the indexer API
