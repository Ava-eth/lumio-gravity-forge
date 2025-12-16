-- Migration: Create indexer_state table and cleanup marketplace data
-- Date: 2024-12-16
-- 
-- This migration:
-- 1. Creates indexer_state table for edge function tracking
-- 2. Cleans up any invalid marketplace_items entries
-- 3. Ensures data consistency

-- Create indexer_state table
CREATE TABLE IF NOT EXISTS indexer_state (
  id SERIAL PRIMARY KEY,
  indexer_name TEXT UNIQUE NOT NULL,
  last_processed_block BIGINT NOT NULL,
  last_updated TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_indexer_state_name ON indexer_state(indexer_name);

-- Insert initial state for marketplace events indexer
-- Starting from block 114690000 (recent) to capture current listings
INSERT INTO indexer_state (indexer_name, last_processed_block, last_updated)
VALUES ('all_marketplace_events', 114690000, NOW())
ON CONFLICT (indexer_name) DO UPDATE SET
  last_updated = NOW();

-- Clean up any marketplace_items that don't match nft_metadata state
-- This removes entries where the NFT isn't actually listed
DELETE FROM marketplace_items mi
WHERE mi.is_active = true
  AND NOT EXISTS (
    SELECT 1 FROM nft_metadata nm
    WHERE nm.collection_address = mi.contract_address
      AND nm.token_id = mi.token_id
      AND nm.is_listed = true
  );

-- Verify the setup
SELECT 
  'indexer_state created' as status,
  COUNT(*) as rows
FROM indexer_state
WHERE indexer_name = 'all_marketplace_events';

SELECT 
  'Active marketplace items' as status,
  COUNT(*) as count
FROM marketplace_items
WHERE is_active = true;

COMMENT ON TABLE indexer_state IS 
'Tracks the last processed block for various blockchain indexers to prevent duplicate event processing';
