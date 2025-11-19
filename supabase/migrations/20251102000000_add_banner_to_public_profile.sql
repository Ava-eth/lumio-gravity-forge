-- Add banner_url to public profile view and function
-- This allows banner images to be visible on all user profiles

-- Update the public view to include banner_url
CREATE OR REPLACE VIEW public.user_public_profiles AS
SELECT 
  id,
  display_name,
  avatar_url,
  banner_url,
  is_verified_creator,
  created_at
FROM users;

-- Update the security definer function to include banner_url in public data
-- FIXED: Normalize wallet addresses to lowercase for case-insensitive comparison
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
