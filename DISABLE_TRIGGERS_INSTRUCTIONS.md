# Disable Duplicate Activity Triggers - Manual Instructions

## Problem
Currently receiving 2-3 duplicate notifications for each marketplace action:
- When listing: 3 notifications appear
- When delisting: 2 notifications appear

## Root Cause
Activities are being inserted by BOTH:
1. **Database triggers** (original system) - fires on nft_metadata table changes
2. **Event listener** (useMarketplaceEventListener) - listens to blockchain events

## Solution
Disable the database triggers since the event listener now has better deduplication.

## Manual Steps (via Supabase Dashboard)

1. Go to: https://supabase.com/dashboard/project/qgpfqigfgnlexepgkncd/database/triggers

2. Find and DELETE these 3 triggers:
   - `trigger_log_marketplace_listing` (on nft_metadata table)
   - `trigger_log_marketplace_delist` (on nft_metadata table)
   - `trigger_log_marketplace_sale` (on nft_metadata table)

3. Or run this SQL in the Supabase SQL Editor:

```sql
-- Disable all marketplace activity triggers
DROP TRIGGER IF EXISTS trigger_log_marketplace_listing ON nft_metadata;
DROP TRIGGER IF EXISTS trigger_log_marketplace_delist ON nft_metadata;
DROP TRIGGER IF EXISTS trigger_log_marketplace_sale ON nft_metadata;

-- Add comments to document the change
COMMENT ON FUNCTION log_marketplace_listing() IS 
'DISABLED 2025-12-02: Activities now tracked by useMarketplaceEventListener to prevent duplicates.';

COMMENT ON FUNCTION log_marketplace_delist() IS 
'DISABLED 2025-12-02: Activities now tracked by useMarketplaceEventListener to prevent duplicates.';

COMMENT ON FUNCTION log_marketplace_sale() IS 
'DISABLED 2025-12-02: Activities now tracked by useMarketplaceEventListener to prevent duplicates.';
```

## After Disabling

You should see:
- ✅ Only 1 notification when listing
- ✅ Only 1 notification when delisting
- ✅ Max 2 notifications when buying/selling (one for buyer, one for seller)

## Rollback (if needed)

If you need to re-enable the triggers, run:

```sql
-- Re-enable listing trigger
CREATE TRIGGER trigger_log_marketplace_listing
AFTER UPDATE OF is_listed ON nft_metadata
FOR EACH ROW
EXECUTE FUNCTION log_marketplace_listing();

-- Re-enable delist trigger  
CREATE TRIGGER trigger_log_marketplace_delist
AFTER UPDATE OF is_listed ON nft_metadata
FOR EACH ROW
EXECUTE FUNCTION log_marketplace_delist();

-- Re-enable sale trigger
CREATE TRIGGER trigger_log_marketplace_sale
AFTER UPDATE OF owner_address ON nft_metadata
FOR EACH ROW
EXECUTE FUNCTION log_marketplace_sale();
```

## Migration File Location

The migration is saved in:
`supabase/migrations/20251202_disable_duplicate_activity_triggers.sql`

This will be applied automatically when deploying to new environments.
