-- Add spotlight fields to collections table
ALTER TABLE collections 
ADD COLUMN IF NOT EXISTS is_spotlight BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS spotlight_priority INTEGER DEFAULT 0;

-- Create index for spotlight queries
CREATE INDEX IF NOT EXISTS idx_collections_spotlight ON collections(is_spotlight, spotlight_priority) WHERE is_spotlight = true;

-- Add some example spotlight projects (optional - for demo purposes)
UPDATE collections 
SET is_spotlight = true, 
    spotlight_priority = 100 
WHERE id IN (
  SELECT id FROM collections 
  ORDER BY created_at DESC 
  LIMIT 3
);