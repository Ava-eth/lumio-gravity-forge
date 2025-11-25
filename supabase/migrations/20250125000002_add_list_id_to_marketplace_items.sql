-- Add list_id column to external_marketplace_items to track marketplace listing IDs
-- This allows us to match Canceled events (which only have listId) to specific NFTs

ALTER TABLE external_marketplace_items
ADD COLUMN list_id BIGINT;

-- Add index for faster lookups by list_id
CREATE INDEX idx_external_marketplace_items_list_id 
ON external_marketplace_items(list_id);

-- Add comment explaining the field
COMMENT ON COLUMN external_marketplace_items.list_id IS 'The marketplace listing ID from TheOpenMarket contract. Used to match Canceled events to specific NFTs.';
