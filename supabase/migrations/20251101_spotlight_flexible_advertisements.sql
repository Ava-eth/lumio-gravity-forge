-- Add flexible spotlight columns for custom advertisements
-- This allows spotlight to feature both collections and custom advertisements

-- Add new columns to user_contracts table
ALTER TABLE user_contracts 
ADD COLUMN IF NOT EXISTS spotlight_type TEXT DEFAULT 'collection' CHECK (spotlight_type IN ('collection', 'advertisement')),
ADD COLUMN IF NOT EXISTS spotlight_title TEXT,
ADD COLUMN IF NOT EXISTS spotlight_description TEXT,
ADD COLUMN IF NOT EXISTS spotlight_button_text TEXT;

-- Update existing spotlight entries to have type 'collection'
UPDATE user_contracts 
SET spotlight_type = 'collection' 
WHERE is_spotlight = true AND spotlight_type IS NULL;

-- Add comment to document the columns
COMMENT ON COLUMN user_contracts.spotlight_type IS 'Type of spotlight item: collection (uses contract data) or advertisement (uses custom fields)';
COMMENT ON COLUMN user_contracts.spotlight_title IS 'Custom title for advertisements. If NULL and type=collection, uses contract_name';
COMMENT ON COLUMN user_contracts.spotlight_description IS 'Custom description for advertisements. If NULL and type=collection, uses minted/supply info';
COMMENT ON COLUMN user_contracts.spotlight_button_text IS 'Custom button text. If NULL, uses "View Creator" or "Learn More" based on spotlight_action';
