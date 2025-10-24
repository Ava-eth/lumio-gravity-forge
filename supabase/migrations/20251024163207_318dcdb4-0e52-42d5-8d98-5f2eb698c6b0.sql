-- Add columns to activities table for better marketplace tracking
ALTER TABLE activities 
ADD COLUMN IF NOT EXISTS nft_name TEXT,
ADD COLUMN IF NOT EXISTS nft_image_url TEXT,
ADD COLUMN IF NOT EXISTS collection_address TEXT,
ADD COLUMN IF NOT EXISTS token_id INTEGER,
ADD COLUMN IF NOT EXISTS buyer_address TEXT,
ADD COLUMN IF NOT EXISTS seller_address TEXT;

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_activities_collection_address ON activities(collection_address);
CREATE INDEX IF NOT EXISTS idx_activities_buyer_address ON activities(buyer_address);
CREATE INDEX IF NOT EXISTS idx_activities_seller_address ON activities(seller_address);

-- Enable realtime for activities table
ALTER PUBLICATION supabase_realtime ADD TABLE activities;

-- Function to log marketplace sale activity
CREATE OR REPLACE FUNCTION log_marketplace_sale()
RETURNS TRIGGER AS $$
DECLARE
  seller_user_id UUID;
  buyer_user_id UUID;
  nft_data RECORD;
BEGIN
  -- Get seller user ID from wallet address
  SELECT id INTO seller_user_id 
  FROM users 
  WHERE LOWER(wallet_address) = LOWER(OLD.owner_address);
  
  -- Get buyer user ID from wallet address
  SELECT id INTO buyer_user_id 
  FROM users 
  WHERE LOWER(wallet_address) = LOWER(NEW.owner_address);
  
  -- Get NFT metadata
  SELECT name, image_url INTO nft_data
  FROM nft_metadata
  WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
  AND token_id = NEW.token_id
  LIMIT 1;
  
  -- Log sale activity for seller
  IF seller_user_id IS NOT NULL THEN
    INSERT INTO activities (
      user_id,
      activity_type,
      from_address,
      to_address,
      price,
      currency,
      nft_name,
      nft_image_url,
      collection_address,
      token_id,
      buyer_address,
      seller_address
    ) VALUES (
      seller_user_id,
      'sale',
      OLD.owner_address,
      NEW.owner_address,
      NEW.price,
      'G',
      COALESCE(nft_data.name, 'NFT #' || NEW.token_id),
      nft_data.image_url,
      NEW.collection_address,
      NEW.token_id,
      NEW.owner_address,
      OLD.owner_address
    );
  END IF;
  
  -- Log purchase activity for buyer
  IF buyer_user_id IS NOT NULL THEN
    INSERT INTO activities (
      user_id,
      activity_type,
      from_address,
      to_address,
      price,
      currency,
      nft_name,
      nft_image_url,
      collection_address,
      token_id,
      buyer_address,
      seller_address
    ) VALUES (
      buyer_user_id,
      'purchase',
      OLD.owner_address,
      NEW.owner_address,
      NEW.price,
      'G',
      COALESCE(nft_data.name, 'NFT #' || NEW.token_id),
      nft_data.image_url,
      NEW.collection_address,
      NEW.token_id,
      NEW.owner_address,
      OLD.owner_address
    );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for nft_metadata updates (when owner changes and there's a price)
DROP TRIGGER IF EXISTS trigger_log_marketplace_sale ON nft_metadata;
CREATE TRIGGER trigger_log_marketplace_sale
AFTER UPDATE OF owner_address ON nft_metadata
FOR EACH ROW
WHEN (OLD.owner_address IS DISTINCT FROM NEW.owner_address AND NEW.price > 0)
EXECUTE FUNCTION log_marketplace_sale();

-- Function to log listing activity
CREATE OR REPLACE FUNCTION log_marketplace_listing()
RETURNS TRIGGER AS $$
DECLARE
  user_id_val UUID;
  nft_data RECORD;
BEGIN
  -- Get user ID from wallet address
  SELECT id INTO user_id_val 
  FROM users 
  WHERE LOWER(wallet_address) = LOWER(NEW.owner_address);
  
  -- Get NFT metadata
  SELECT name, image_url INTO nft_data
  FROM nft_metadata
  WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
  AND token_id = NEW.token_id
  LIMIT 1;
  
  -- Log listing activity
  IF user_id_val IS NOT NULL AND NEW.is_listed = true AND (OLD.is_listed = false OR OLD.is_listed IS NULL) THEN
    INSERT INTO activities (
      user_id,
      activity_type,
      price,
      currency,
      nft_name,
      nft_image_url,
      collection_address,
      token_id,
      seller_address
    ) VALUES (
      user_id_val,
      'list',
      NEW.price,
      'G',
      COALESCE(nft_data.name, 'NFT #' || NEW.token_id),
      nft_data.image_url,
      NEW.collection_address,
      NEW.token_id,
      NEW.owner_address
    );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for listing
DROP TRIGGER IF EXISTS trigger_log_marketplace_listing ON nft_metadata;
CREATE TRIGGER trigger_log_marketplace_listing
AFTER UPDATE OF is_listed ON nft_metadata
FOR EACH ROW
EXECUTE FUNCTION log_marketplace_listing();