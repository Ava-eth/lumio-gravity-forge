-- Merge notifications into activities table for unified activity/notification system
-- This allows activities to also function as notifications

-- Step 1: Add notification-specific fields to activities table
ALTER TABLE public.activities 
  ADD COLUMN IF NOT EXISTS title TEXT,
  ADD COLUMN IF NOT EXISTS message TEXT,
  ADD COLUMN IF NOT EXISTS is_read BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS nft_name TEXT,
  ADD COLUMN IF NOT EXISTS nft_image_url TEXT,
  ADD COLUMN IF NOT EXISTS collection_name TEXT,
  ADD COLUMN IF NOT EXISTS collection_address TEXT,
  ADD COLUMN IF NOT EXISTS token_id TEXT;

-- Mark all existing activities as read (only new ones will be unread)
UPDATE public.activities 
SET is_read = true 
WHERE is_read IS NULL OR created_at < NOW();

-- Step 2: Expand activity_type to include all notification types
ALTER TABLE public.activities 
  DROP CONSTRAINT IF EXISTS activities_activity_type_check;

ALTER TABLE public.activities 
  ADD CONSTRAINT activities_activity_type_check 
  CHECK (activity_type IN (
    'mint',
    'list',
    'sale',
    'transfer',
    'like',
    'deploy',
    'follow',
    'delist',
    'purchase',
    'buy',
    'sell',
    'bid',
    'auction_start',
    'auction_end',
    'auction_won',
    'auction_outbid',
    'offer_received',
    'offer_accepted'
  ));

-- Step 3: Add indexes for notification features
CREATE INDEX IF NOT EXISTS idx_activities_is_read ON public.activities(is_read);
CREATE INDEX IF NOT EXISTS idx_activities_user_unread ON public.activities(user_id, is_read) WHERE is_read = false;

-- Step 4: Update RLS policies to support notifications
DROP POLICY IF EXISTS "Users can update own activities" ON public.activities;

CREATE POLICY "Users can update own activities"
  ON public.activities
  FOR UPDATE
  USING (
    user_id IN (
      SELECT id FROM public.users 
      WHERE wallet_address ILIKE (
        SELECT wallet_address FROM public.users 
        WHERE id = auth.uid()
      )
    )
  );

-- Step 5: Create helper function to auto-generate title and message based on activity_type
CREATE OR REPLACE FUNCTION generate_activity_notification()
RETURNS TRIGGER AS $$
DECLARE
  activity_title TEXT;
  activity_message TEXT;
  activity_emoji TEXT;
BEGIN
  -- Generate title and message based on activity type if not provided
  IF NEW.title IS NULL THEN
    CASE NEW.activity_type
      WHEN 'like' THEN
        activity_emoji := '❤️';
        activity_title := activity_emoji || ' New Like';
        activity_message := COALESCE(NEW.nft_name, 'Your NFT') || ' received a like';
      WHEN 'follow' THEN
        activity_emoji := '👤';
        activity_title := activity_emoji || ' New Follower';
        activity_message := 'You have a new follower';
      WHEN 'buy', 'purchase' THEN
        activity_emoji := '🛒';
        activity_title := activity_emoji || ' Purchase Complete';
        activity_message := 'You bought ' || COALESCE(NEW.nft_name, 'an NFT');
      WHEN 'sale', 'sell' THEN
        activity_emoji := '💰';
        activity_title := activity_emoji || ' NFT Sold';
        activity_message := COALESCE(NEW.nft_name, 'Your NFT') || ' has been sold';
      WHEN 'list' THEN
        activity_emoji := '📝';
        activity_title := activity_emoji || ' Listed for Sale';
        activity_message := COALESCE(NEW.nft_name, 'Your NFT') || ' is now listed';
      WHEN 'delist' THEN
        activity_emoji := '❌';
        activity_title := activity_emoji || ' NFT Delisted';
        activity_message := COALESCE(NEW.nft_name, 'Your NFT') || ' has been removed from the marketplace';
      WHEN 'bid' THEN
        activity_emoji := '💵';
        activity_title := activity_emoji || ' New Bid';
        activity_message := 'Someone bid on ' || COALESCE(NEW.nft_name, 'your NFT');
      WHEN 'auction_start' THEN
        activity_emoji := '🎯';
        activity_title := activity_emoji || ' Auction Started';
        activity_message := 'Auction for ' || COALESCE(NEW.nft_name, 'your NFT') || ' has started';
      WHEN 'auction_end' THEN
        activity_emoji := '⏰';
        activity_title := activity_emoji || ' Auction Ended';
        activity_message := 'Auction for ' || COALESCE(NEW.nft_name, 'your NFT') || ' has ended';
      WHEN 'auction_won' THEN
        activity_emoji := '🏆';
        activity_title := activity_emoji || ' Auction Won!';
        activity_message := 'You won the auction for ' || COALESCE(NEW.nft_name, 'an NFT');
      WHEN 'auction_outbid' THEN
        activity_emoji := '⚠️';
        activity_title := activity_emoji || ' Outbid';
        activity_message := 'You were outbid on ' || COALESCE(NEW.nft_name, 'an NFT');
      WHEN 'mint' THEN
        activity_emoji := '✨';
        activity_title := activity_emoji || ' NFT Minted';
        activity_message := COALESCE(NEW.nft_name, 'New NFT') || ' has been minted';
      WHEN 'transfer' THEN
        activity_emoji := '📤';
        activity_title := activity_emoji || ' NFT Transferred';
        activity_message := COALESCE(NEW.nft_name, 'NFT') || ' has been transferred';
      WHEN 'deploy' THEN
        activity_emoji := '🚀';
        activity_title := activity_emoji || ' Collection Deployed';
        activity_message := COALESCE(NEW.collection_name, 'New collection') || ' has been deployed';
      ELSE
        activity_title := 'Activity';
        activity_message := 'New activity recorded';
    END CASE;
    
    NEW.title := activity_title;
    NEW.message := activity_message;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 6: Create trigger to auto-generate notifications
DROP TRIGGER IF EXISTS trg_generate_activity_notification ON public.activities;

CREATE TRIGGER trg_generate_activity_notification
  BEFORE INSERT ON public.activities
  FOR EACH ROW
  EXECUTE FUNCTION generate_activity_notification();

-- Step 7: Add comment
COMMENT ON TABLE public.activities IS 'Unified activity and notification system for all platform events including likes, follows, marketplace actions, auctions, and on-chain transactions';

COMMENT ON COLUMN public.activities.is_read IS 'Whether the user has seen this activity/notification';
COMMENT ON COLUMN public.activities.title IS 'Auto-generated or custom notification title';
COMMENT ON COLUMN public.activities.message IS 'Auto-generated or custom notification message';
