-- ============================================================================
-- ADD COLLECTION PAGE PRIORITY TO EXTERNAL COLLECTIONS
-- ============================================================================
-- This migration adds the collection_page_priority column to external_collection_settings
-- to support priority sorting on the Collections marketplace page
-- ============================================================================

-- Add collection_page_priority column to external_collection_settings
ALTER TABLE external_collection_settings
ADD COLUMN IF NOT EXISTS collection_page_priority INTEGER DEFAULT 0;

-- Create index for collection page priority sorting
CREATE INDEX IF NOT EXISTS idx_external_collection_settings_collection_page_priority
ON external_collection_settings(collection_page_priority DESC)
WHERE collection_page_priority > 0;

-- Add comment
COMMENT ON COLUMN external_collection_settings.collection_page_priority IS 
'Priority for Collections marketplace page display. 1000+ = Official, 100-999 = Featured, 0-99 = Community';
