-- Drop old trigger if exists
DROP TRIGGER IF EXISTS check_verification_trigger ON users;

-- Recreate the trigger function with correct logic
CREATE OR REPLACE FUNCTION public.check_verification_requirements()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Check if profile is complete
  NEW.profile_completed = (
    NEW.display_name IS NOT NULL AND NEW.display_name != '' AND
    NEW.avatar_url IS NOT NULL AND NEW.avatar_url != '' AND
    NEW.banner_url IS NOT NULL AND NEW.banner_url != ''
  );
  
  -- Check if verification requirements are met:
  -- 1. Profile complete
  -- 2. Galxe Passport verified
  -- 3. At least 5 collections deployed
  -- 4. Discord account connected
  IF NEW.profile_completed = true 
     AND NEW.galxe_passport_verified = true 
     AND NEW.collections_deployed >= 5 
     AND NEW.discord_username IS NOT NULL 
     AND NEW.discord_username != '' THEN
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

-- Attach trigger to users table on INSERT and UPDATE
CREATE TRIGGER check_verification_trigger
  BEFORE INSERT OR UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION public.check_verification_requirements();