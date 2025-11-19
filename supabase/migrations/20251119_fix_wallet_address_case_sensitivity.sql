-- Fix wallet address case sensitivity in user profile functions
-- This ensures profile data is returned correctly regardless of wallet address case

-- Update get_safe_user_profile to use case-insensitive wallet comparison
CREATE OR REPLACE FUNCTION public.get_safe_user_profile(target_user_id uuid, viewer_wallet text DEFAULT NULL)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_data json;
  is_own_profile boolean := false;
BEGIN
  -- Check if viewing own profile (normalize both addresses to lowercase)
  IF viewer_wallet IS NOT NULL THEN
    SELECT EXISTS(
      SELECT 1 FROM users 
      WHERE id = target_user_id 
      AND LOWER(wallet_address) = LOWER(viewer_wallet)
    ) INTO is_own_profile;
  END IF;
  
  -- Return appropriate data based on ownership
  IF is_own_profile THEN
    -- Return full profile data for own profile
    SELECT to_json(u.*) INTO user_data
    FROM users u
    WHERE u.id = target_user_id;
  ELSE
    -- Return only public data for others (including banner_url for profile display)
    SELECT json_build_object(
      'id', u.id,
      'display_name', u.display_name,
      'avatar_url', u.avatar_url,
      'banner_url', u.banner_url,
      'is_verified_creator', u.is_verified_creator,
      'created_at', u.created_at,
      'discord_username', u.discord_username
    ) INTO user_data
    FROM users u
    WHERE u.id = target_user_id;
  END IF;
  
  RETURN user_data;
END;
$$;

-- Update get_safe_user_profile_by_wallet to use case-insensitive wallet lookup
CREATE OR REPLACE FUNCTION public.get_safe_user_profile_by_wallet(target_wallet text, viewer_wallet text DEFAULT NULL)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_user_id uuid;
  user_data json;
BEGIN
  -- Get user ID from wallet address (normalize to lowercase for case-insensitive match)
  SELECT id INTO target_user_id
  FROM users
  WHERE LOWER(wallet_address) = LOWER(target_wallet);
  
  IF target_user_id IS NULL THEN
    RETURN NULL;
  END IF;
  
  -- Use the existing function
  SELECT public.get_safe_user_profile(target_user_id, viewer_wallet) INTO user_data;
  
  RETURN user_data;
END;
$$;
