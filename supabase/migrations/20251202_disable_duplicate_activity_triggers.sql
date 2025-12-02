-- ============================================================================
-- DISABLE DUPLICATE ACTIVITY TRIGGERS
-- ============================================================================
-- Problem: Activities are being inserted by BOTH database triggers AND 
-- client-side event listener, causing 2-3 duplicate notifications per action.
--
-- Solution: Disable database triggers since the event listener (useMarketplaceEventListener)
-- now has proper deduplication and transaction hash tracking.
--
-- The event listener is more reliable because:
-- 1. It captures transaction_hash from blockchain events
-- 2. It has composite key deduplication (tx + type + collection + token)
-- 3. It processes events from both OpenMarket and LumioMarketplace
-- 4. It has better error logging
-- ============================================================================

-- Disable listing trigger (fires when is_listed changes to true)
DROP TRIGGER IF EXISTS trigger_log_marketplace_listing ON nft_metadata;

-- Disable delist trigger (fires when is_listed changes to false)
DROP TRIGGER IF EXISTS trigger_log_marketplace_delist ON nft_metadata;

-- Disable sale trigger (fires when owner_address changes)
DROP TRIGGER IF EXISTS trigger_log_marketplace_sale ON nft_metadata;

-- Keep the functions in case we need to re-enable, but they won't fire
COMMENT ON FUNCTION log_marketplace_listing() IS 
'DISABLED: Activities now tracked by client-side event listener (useMarketplaceEventListener) to prevent duplicates. Trigger removed on 2025-12-02.';

COMMENT ON FUNCTION log_marketplace_delist() IS 
'DISABLED: Activities now tracked by client-side event listener (useMarketplaceEventListener) to prevent duplicates. Trigger removed on 2025-12-02.';

COMMENT ON FUNCTION log_marketplace_sale() IS 
'DISABLED: Activities now tracked by client-side event listener (useMarketplaceEventListener) to prevent duplicates. Trigger removed on 2025-12-02.';

-- Note: We keep the unique index from previous migration to prevent duplicates
-- from the event listener itself:
-- idx_activities_unique_tx ON activities(transaction_hash, activity_type, collection_address, token_id, user_id, created_at)
