-- ============================================================================
-- QUICK FIX: Stop the infinite loop immediately
-- ============================================================================
-- Run this FIRST to stop the hanging queries
-- Then run EMERGENCY_FIX_INFINITE_LOOP_TRIGGER.sql for the complete fix
-- ============================================================================

-- Drop the problematic trigger
DROP TRIGGER IF EXISTS trigger_sync_marketplace_items ON nft_metadata;

-- Verify it's gone
SELECT 
  'Trigger dropped successfully' as status,
  COUNT(*) as remaining_triggers
FROM pg_trigger
WHERE tgname = 'trigger_sync_marketplace_items';

-- ============================================================================
-- Next step: Run EMERGENCY_FIX_INFINITE_LOOP_TRIGGER.sql to recreate it safely
-- ============================================================================
