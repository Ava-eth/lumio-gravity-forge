-- Add hero_priority and banner_image columns for Hero Carousel feature
-- This allows collections to have custom banners and be featured in the hero carousel

-- Add banner_image column to user_contracts (Lumio Factory collections)
ALTER TABLE user_contracts 
ADD COLUMN IF NOT EXISTS banner_image TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS hero_priority INTEGER DEFAULT NULL;

-- Add banner_image column to external_collection_settings (external collections)
ALTER TABLE external_collection_settings 
ADD COLUMN IF NOT EXISTS banner_image TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS hero_priority INTEGER DEFAULT NULL;

-- Add indexes for hero_priority for efficient ordering
CREATE INDEX IF NOT EXISTS idx_user_contracts_hero_priority
ON user_contracts(hero_priority ASC)
WHERE hero_priority IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_external_collection_settings_hero_priority
ON external_collection_settings(hero_priority ASC)
WHERE hero_priority IS NOT NULL;

-- Add comments for documentation
COMMENT ON COLUMN user_contracts.banner_image IS 'Custom banner image URL for collection (used in hero carousel)';
COMMENT ON COLUMN user_contracts.hero_priority IS 'Priority order for homepage hero carousel (lower = higher priority). NULL = not in hero carousel.';

COMMENT ON COLUMN external_collection_settings.banner_image IS 'Custom banner image URL for collection (used in hero carousel)';
COMMENT ON COLUMN external_collection_settings.hero_priority IS 'Priority order for homepage hero carousel (lower = higher priority). NULL = not in hero carousel.';
