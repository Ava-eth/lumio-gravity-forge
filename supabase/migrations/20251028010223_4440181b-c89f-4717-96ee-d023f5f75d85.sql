-- Update verification requirements function to use Discord connection
-- New requirements:
-- 1. Profile completed (display name, bio, avatar)
-- 2. Galxe Passport verified
-- 3. At least 5 collections deployed
-- 4. Discord account connected (replaces NFT sales/purchases requirement)

CREATE OR REPLACE FUNCTION public.check_verification_requirements()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
BEGIN
  -- Check if profile is complete
  NEW.profile_completed = public.check_profile_completion(NEW);
  
  -- Check if verification requirements are met:
  -- 1. Galxe Passport verified
  -- 2. At least 5 collections deployed
  -- 3. Discord account connected
  IF NEW.profile_completed = true 
     AND NEW.galxe_passport_verified = true 
     AND NEW.collections_deployed >= 5 
     AND NEW.discord_username IS NOT NULL 
     AND NEW.discord_id IS NOT NULL THEN
    NEW.is_verified_creator = true;
    IF OLD.verification_date IS NULL THEN
      NEW.verification_date = now();
    END IF;
  ELSE
    NEW.is_verified_creator = false;
  END IF;
  
  RETURN NEW;
END;
$function$;