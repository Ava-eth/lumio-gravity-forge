-- Add is_featured column to reward_cards for spotlight functionality
-- Only one card can be featured at a time (enforced by trigger)

ALTER TABLE reward_cards 
ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false;

-- Add gradient customization for spotlight
ALTER TABLE reward_cards
ADD COLUMN IF NOT EXISTS gradient_from TEXT DEFAULT '#F97316',
ADD COLUMN IF NOT EXISTS gradient_to TEXT DEFAULT '#DC2626';

-- Create index for faster featured card lookup
CREATE INDEX IF NOT EXISTS idx_reward_cards_featured ON reward_cards(is_featured) WHERE is_featured = true;

-- Function to ensure only one card is featured at a time
CREATE OR REPLACE FUNCTION ensure_single_featured_reward()
RETURNS TRIGGER AS $$
BEGIN
  -- If this card is being set to featured
  IF NEW.is_featured = true THEN
    -- Unfeature all other cards
    UPDATE reward_cards 
    SET is_featured = false 
    WHERE id != NEW.id AND is_featured = true;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to enforce single featured card
DROP TRIGGER IF EXISTS trigger_single_featured_reward ON reward_cards;
CREATE TRIGGER trigger_single_featured_reward
  BEFORE INSERT OR UPDATE OF is_featured ON reward_cards
  FOR EACH ROW
  WHEN (NEW.is_featured = true)
  EXECUTE FUNCTION ensure_single_featured_reward();

-- Comment
COMMENT ON COLUMN reward_cards.is_featured IS 'Featured card appears in spotlight header on rewards page (only one at a time)';
COMMENT ON COLUMN reward_cards.gradient_from IS 'Starting color for spotlight gradient (hex format)';
COMMENT ON COLUMN reward_cards.gradient_to IS 'Ending color for spotlight gradient (hex format)';
