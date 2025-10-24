-- Add columns to track user verification requirements
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS collections_deployed INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS nfts_sold INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS nfts_bought INTEGER DEFAULT 0;

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_users_verification_stats ON users(collections_deployed, nfts_sold, nfts_bought);

-- Update verification trigger to check new requirements
CREATE OR REPLACE FUNCTION public.check_verification_requirements()
RETURNS TRIGGER AS $$
BEGIN
  -- Check if profile is complete
  NEW.profile_completed = public.check_profile_completion(NEW);
  
  -- Check if verification requirements are met:
  -- 1. Galxe Passport verified
  -- 2. At least 5 collections deployed
  -- 3. Either 5 NFTs sold OR 1 NFT bought
  IF NEW.profile_completed = true 
     AND NEW.galxe_passport_verified = true 
     AND NEW.collections_deployed >= 5 
     AND (NEW.nfts_sold >= 5 OR NEW.nfts_bought >= 1) THEN
    NEW.is_verified_creator = true;
    IF OLD.verification_date IS NULL THEN
      NEW.verification_date = now();
    END IF;
  ELSE
    NEW.is_verified_creator = false;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Replace the old trigger with the new one
DROP TRIGGER IF EXISTS update_creator_verification ON users;
CREATE TRIGGER update_creator_verification
  BEFORE INSERT OR UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION public.check_verification_requirements();

-- Function to increment collection count
CREATE OR REPLACE FUNCTION public.increment_user_collections(user_wallet TEXT)
RETURNS void AS $$
BEGIN
  UPDATE users 
  SET collections_deployed = collections_deployed + 1
  WHERE wallet_address = user_wallet;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Function to increment NFT transaction counts
CREATE OR REPLACE FUNCTION public.increment_user_nft_transactions(user_wallet TEXT, transaction_type TEXT)
RETURNS void AS $$
BEGIN
  IF transaction_type = 'sold' THEN
    UPDATE users 
    SET nfts_sold = nfts_sold + 1
    WHERE wallet_address = user_wallet;
  ELSIF transaction_type = 'bought' THEN
    UPDATE users 
    SET nfts_bought = nfts_bought + 1
    WHERE wallet_address = user_wallet;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;