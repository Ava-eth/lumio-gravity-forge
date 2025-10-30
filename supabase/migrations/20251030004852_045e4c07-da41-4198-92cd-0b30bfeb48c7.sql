-- Fix verification trigger to never downgrade verified status
DROP TRIGGER IF EXISTS check_verification_trigger ON users;

CREATE OR REPLACE FUNCTION public.check_verification_requirements()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Update profile_completed status
  NEW.profile_completed = (
    NEW.display_name IS NOT NULL AND NEW.display_name != '' AND
    NEW.avatar_url IS NOT NULL AND NEW.avatar_url != '' AND
    NEW.banner_url IS NOT NULL AND NEW.banner_url != ''
  );
  
  -- Only UPGRADE to verified, never downgrade
  -- Once a user is verified, they stay verified unless manually changed
  IF (OLD.is_verified_creator = false OR OLD.is_verified_creator IS NULL) THEN
    -- Check if all verification requirements are met
    IF NEW.profile_completed = true 
       AND NEW.galxe_passport_verified = true 
       AND NEW.collections_deployed >= 5 
       AND NEW.discord_username IS NOT NULL 
       AND NEW.discord_username != '' THEN
      NEW.is_verified_creator = true;
      NEW.verification_date = now();
    END IF;
  END IF;
  -- If already verified, keep verified status (no ELSE clause to reset)
  
  RETURN NEW;
END;
$$;

-- Attach trigger to users table
CREATE TRIGGER check_verification_trigger
  BEFORE INSERT OR UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION public.check_verification_requirements();