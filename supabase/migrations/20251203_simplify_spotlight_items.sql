-- Simplify spotlight_items table - remove collection dependency, make it generic content cards
-- This migration removes the dual-type system and makes all spotlights work the same way

-- Step 1: Drop the old constraint that enforced collection vs advertisement types
ALTER TABLE spotlight_items 
  DROP CONSTRAINT IF EXISTS valid_spotlight_item;

-- Step 2: Remove collection-specific columns
ALTER TABLE spotlight_items 
  DROP COLUMN IF EXISTS collection_id,
  DROP COLUMN IF EXISTS type;

-- Step 3: Add subtitle field for secondary text (e.g., "By Creator Name" or "50/100 Minted")
ALTER TABLE spotlight_items 
  ADD COLUMN IF NOT EXISTS subtitle TEXT;

-- Step 4: Make required fields NOT NULL
ALTER TABLE spotlight_items
  ALTER COLUMN title SET NOT NULL,
  ALTER COLUMN image_url SET NOT NULL,
  ALTER COLUMN target_url SET NOT NULL;

-- Step 5: Set default values for optional fields
ALTER TABLE spotlight_items
  ALTER COLUMN button_text SET DEFAULT 'Learn More',
  ALTER COLUMN description SET DEFAULT '';

-- Step 6: Drop old indexes related to collections
DROP INDEX IF EXISTS idx_spotlight_items_collection;

-- Step 7: Update index to reflect new simplified structure
DROP INDEX IF EXISTS idx_spotlight_items_priority;
CREATE INDEX idx_spotlight_items_priority ON spotlight_items(priority DESC, created_at DESC) WHERE is_active = true;

-- Step 8: Add comment explaining the new structure
COMMENT ON TABLE spotlight_items IS 'Generic spotlight content cards - no blockchain dependency. All data from database for fast loading.';
COMMENT ON COLUMN spotlight_items.title IS 'Main heading displayed on spotlight card';
COMMENT ON COLUMN spotlight_items.subtitle IS 'Secondary text below title (e.g., creator name, mint count)';
COMMENT ON COLUMN spotlight_items.description IS 'Longer description shown on hover/desktop';
COMMENT ON COLUMN spotlight_items.image_url IS 'Image from R2 bucket (uploaded via Supabase storage)';
COMMENT ON COLUMN spotlight_items.button_text IS 'CTA button text (default: Learn More)';
COMMENT ON COLUMN spotlight_items.target_url IS 'Destination URL (internal or external)';
COMMENT ON COLUMN spotlight_items.priority IS 'Display order (higher = shown first)';
