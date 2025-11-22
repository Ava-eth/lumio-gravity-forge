-- Improve follow and sale notifications
-- This migration adds the 'followed' activity type and updates notification messages

-- Step 1: Add 'followed' activity type for follower notifications
ALTER TABLE public.activities 
  DROP CONSTRAINT IF EXISTS activities_activity_type_check;

ALTER TABLE public.activities 
  ADD CONSTRAINT activities_activity_type_check 
  CHECK (activity_type IN (
    'mint',           -- NFT minted
    'list',           -- NFT listed for sale
    'delist',         -- NFT delisted from marketplace
    'sale',           -- NFT sold (seller notification)
    'purchase',       -- NFT purchased (buyer notification)
    'transfer',       -- NFT transferred
    'like',           -- NFT liked
    'deploy',         -- Collection deployed
    'follow',         -- User followed (followee notification)
    'followed',       -- User followed someone (follower notification)
    'bid',            -- Bid placed on auction (seller notification)
    'auction_start',  -- Auction started (seller notification)
    'auction_end',    -- Auction ended
    'auction_won',    -- Auction won (winner notification)
    'auction_outbid', -- User was outbid (previous bidder notification)
    'offer_received', -- Offer received (seller notification)
    'offer_made',     -- Offer made (buyer notification)
    'offer_accepted'  -- Offer accepted (buyer notification)
  ));

-- Step 2: Update the notification generator function to handle new types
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
        -- Get follower's display name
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
        activity_message := 'Someone placed a bid on ' || COALESCE(NEW.nft_name, 'your NFT') ||
                           CASE WHEN NEW.price IS NOT NULL THEN ' for ' || NEW.price || ' ' || COALESCE(NEW.currency, 'G')
                           ELSE '' END;
      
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
      
      WHEN 'offer_received' THEN
        activity_emoji := '💎';
        activity_title := activity_emoji || ' New Offer';
        activity_message := 'You received an offer for ' || COALESCE(NEW.nft_name, 'your NFT') ||
                           CASE WHEN NEW.price IS NOT NULL THEN ' of ' || NEW.price || ' ' || COALESCE(NEW.currency, 'G')
                           ELSE '' END;
      
      WHEN 'offer_made' THEN
        activity_emoji := '🤝';
        activity_title := activity_emoji || ' Offer Sent';
        activity_message := 'You made an offer for ' || COALESCE(NEW.nft_name, 'an NFT') ||
                           CASE WHEN NEW.price IS NOT NULL THEN ' of ' || NEW.price || ' ' || COALESCE(NEW.currency, 'G')
                           ELSE '' END;
      
      WHEN 'offer_accepted' THEN
        activity_emoji := '✅';
        activity_title := activity_emoji || ' Offer Accepted!';
        activity_message := 'Your offer for ' || COALESCE(NEW.nft_name, 'an NFT') || ' was accepted';
      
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

-- The trigger already exists from the previous migration, but let's ensure it's using the updated function
DROP TRIGGER IF EXISTS trg_generate_activity_notification ON public.activities;

CREATE TRIGGER trg_generate_activity_notification
  BEFORE INSERT ON public.activities
  FOR EACH ROW
  EXECUTE FUNCTION generate_activity_notification();
