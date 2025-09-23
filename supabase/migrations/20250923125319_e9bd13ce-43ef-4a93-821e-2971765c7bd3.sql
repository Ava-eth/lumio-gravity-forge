-- Add creator verification fields to users table
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS is_verified_creator BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS profile_completed BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS galxe_passport_verified BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS galxe_passport_id TEXT,
ADD COLUMN IF NOT EXISTS verification_date TIMESTAMP WITH TIME ZONE;

-- Create index for better performance on creator queries
CREATE INDEX IF NOT EXISTS idx_users_verified_creator ON public.users(is_verified_creator);
CREATE INDEX IF NOT EXISTS idx_users_profile_completed ON public.users(profile_completed);

-- Create a function to check profile completion
CREATE OR REPLACE FUNCTION public.check_profile_completion(user_row public.users)
RETURNS BOOLEAN 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN user_row.display_name IS NOT NULL 
    AND user_row.display_name != ''
    AND user_row.bio IS NOT NULL 
    AND user_row.bio != ''
    AND user_row.avatar_url IS NOT NULL 
    AND user_row.avatar_url != '';
END;
$$;

-- Create a function to update creator verification status
CREATE OR REPLACE FUNCTION public.update_creator_verification()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if profile is complete
  NEW.profile_completed = public.check_profile_completion(NEW);
  
  -- Update verified creator status if both conditions are met
  IF NEW.profile_completed = true AND NEW.galxe_passport_verified = true THEN
    NEW.is_verified_creator = true;
    IF OLD.verification_date IS NULL THEN
      NEW.verification_date = now();
    END IF;
  ELSE
    NEW.is_verified_creator = false;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger to automatically update verification status
CREATE TRIGGER update_creator_verification_trigger
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.update_creator_verification();

-- Create trigger for new users
CREATE TRIGGER insert_creator_verification_trigger
  BEFORE INSERT ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.update_creator_verification();

-- Update RLS policy for collections to only allow verified creators to create
DROP POLICY IF EXISTS "Users can create collections" ON public.collections;
CREATE POLICY "Verified creators can create collections" ON public.collections
FOR INSERT 
WITH CHECK (
  creator_id IN (
    SELECT id FROM public.users 
    WHERE is_verified_creator = true 
    AND wallet_address = current_setting('request.jwt.claim.wallet_address', true)
  )
);

-- Update RLS policy for NFTs to only allow verified creators to create
DROP POLICY IF EXISTS "Users can create NFTs" ON public.nfts;
CREATE POLICY "Verified creators can create NFTs" ON public.nfts
FOR INSERT 
WITH CHECK (
  creator_id IN (
    SELECT id FROM public.users 
    WHERE is_verified_creator = true 
    AND wallet_address = current_setting('request.jwt.claim.wallet_address', true)
  )
);