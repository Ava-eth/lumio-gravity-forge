-- Add spotlight feature columns to reward_cards table
-- This enables featuring reward cards on the rewards page spotlight

ALTER TABLE reward_cards 
ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS gradient_from TEXT DEFAULT '#F97316',
ADD COLUMN IF NOT EXISTS gradient_to TEXT DEFAULT '#FB923C',
ADD COLUMN IF NOT EXISTS banner_image_url TEXT;

-- Create an index for faster spotlight queries
CREATE INDEX IF NOT EXISTS idx_reward_cards_featured 
ON reward_cards(is_featured) 
WHERE is_featured = true;

-- Ensure only one featured reward is active at a time (optional constraint)
-- Uncomment if you want to enforce single-featured reward
-- CREATE UNIQUE INDEX IF NOT EXISTS idx_reward_cards_single_featured 
-- ON reward_cards(is_featured) 
-- WHERE is_featured = true AND is_active = true;

COMMENT ON COLUMN reward_cards.is_featured IS 'When true, this reward appears in the spotlight banner on the rewards page';
COMMENT ON COLUMN reward_cards.gradient_from IS 'Start color for spotlight gradient (hex code)';
COMMENT ON COLUMN reward_cards.gradient_to IS 'End color for spotlight gradient (hex code)';
COMMENT ON COLUMN reward_cards.banner_image_url IS 'Optional banner/hero image for the spotlight display';
