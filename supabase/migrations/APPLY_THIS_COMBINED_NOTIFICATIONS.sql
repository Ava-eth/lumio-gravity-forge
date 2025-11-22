-- ========================================
-- COMBINED NOTIFICATION SYSTEM MIGRATION
-- Apply this single file to enable all notifications
-- ========================================

-- PART 1: Merge notifications into activities table
-- ================================================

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
    'follow',      -- Person being followed gets: "You have a new follower"
    'followed',    -- Person who clicked follow gets: "You followed [user]"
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


-- PART 2: Create notification generator function
-- ===============================================

CREATE OR REPLACE FUNCTION generate_activity_notification()
RETURNS TRIGGER AS $$
DECLARE
  activity_title TEXT;
  activity_message TEXT;
  activity_emoji TEXT;
  follower_name TEXT;
  followed_name TEXT;
BEGIN
  -- Generate title and message based on activity type if not provided
  IF NEW.title IS NULL THEN
    CASE NEW.activity_type
      WHEN 'like' THEN
        activity_emoji := '❤️';
        activity_title := activity_emoji || ' New Like';
        activity_message := COALESCE(NEW.nft_name, 'Your NFT') || ' received a like';
      
      WHEN 'follow' THEN
        -- Get follower's display name for personalized message
        SELECT COALESCE(display_name, 
                        SUBSTRING(wallet_address FROM 1 FOR 6) || '...' || SUBSTRING(wallet_address FROM LENGTH(wallet_address) - 3))
        INTO follower_name
        FROM users
        WHERE wallet_address = LOWER(NEW.from_address)
        LIMIT 1;
        
        activity_emoji := '👤';
        activity_title := activity_emoji || ' New Follower';
        activity_message := COALESCE(follower_name, 'Someone') || ' is now following you';
      
      WHEN 'followed' THEN
        -- Get the name of person being followed
        SELECT COALESCE(display_name, 
                        SUBSTRING(wallet_address FROM 1 FOR 6) || '...' || SUBSTRING(wallet_address FROM LENGTH(wallet_address) - 3))
        INTO followed_name
        FROM users
        WHERE wallet_address = LOWER(NEW.to_address)
        LIMIT 1;
        
        activity_emoji := '✅';
        activity_title := activity_emoji || ' Following';
        activity_message := 'You are now following ' || COALESCE(followed_name, 'a creator');
      
      WHEN 'buy', 'purchase' THEN
        activity_emoji := '🛒';
        activity_title := activity_emoji || ' Purchase Complete';
        activity_message := 'You bought ' || COALESCE(NEW.nft_name, 'an NFT') || 
                           CASE WHEN NEW.price IS NOT NULL THEN ' for ' || NEW.price || ' ' || COALESCE(NEW.currency, 'G')
                           ELSE '' END;
      
      WHEN 'sale', 'sell' THEN
        activity_emoji := '💰';
        activity_title := activity_emoji || ' NFT Sold!';
        activity_message := COALESCE(NEW.nft_name, 'Your NFT') || ' has been sold' ||
                           CASE WHEN NEW.price IS NOT NULL THEN ' for ' || NEW.price || ' ' || COALESCE(NEW.currency, 'G')
                           ELSE '' END;
      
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
        activity_message := 'Someone bid ' || COALESCE(NEW.price::text || ' ' || COALESCE(NEW.currency, 'G'), '') || ' on ' || COALESCE(NEW.nft_name, 'your NFT');
      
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
      
      WHEN 'offer_received' THEN
        activity_emoji := '💸';
        activity_title := activity_emoji || ' New Offer';
        activity_message := 'You received an offer' || 
                           CASE WHEN NEW.price IS NOT NULL THEN ' of ' || NEW.price || ' ' || COALESCE(NEW.currency, 'G')
                           ELSE '' END || 
                           ' for ' || COALESCE(NEW.nft_name, 'your NFT');
      
      WHEN 'offer_accepted' THEN
        activity_emoji := '✅';
        activity_title := activity_emoji || ' Offer Accepted';
        activity_message := 'Your offer for ' || COALESCE(NEW.nft_name, 'an NFT') || ' was accepted';
      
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

-- Step 5: Create trigger to auto-generate notifications
DROP TRIGGER IF EXISTS trg_generate_activity_notification ON public.activities;

CREATE TRIGGER trg_generate_activity_notification
  BEFORE INSERT ON public.activities
  FOR EACH ROW
  EXECUTE FUNCTION generate_activity_notification();

-- ========================================
-- MIGRATION COMPLETE!
-- ========================================
-- 
-- Notifications are now enabled for:
-- ✅ Follow/Followed
-- ✅ Purchase/Sale (both Lumio & OpenMarket)
-- ✅ Auction Start
-- ✅ Bids (notifies auction owner)
-- ✅ Offers Received/Accepted
-- ✅ Likes
-- ✅ Mint
-- ✅ List/Delist
-- ✅ Transfer
-- ✅ Deploy
--
-- To verify: SELECT * FROM activities WHERE is_read = false;
