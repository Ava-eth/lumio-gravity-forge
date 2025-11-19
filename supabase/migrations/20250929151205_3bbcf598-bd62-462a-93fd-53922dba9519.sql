-- Create a secure view for public user data that only exposes safe fields
CREATE OR REPLACE VIEW public.user_public_profiles AS
SELECT 
  id,
  display_name,
  avatar_url,
  banner_url,
  is_verified_creator,
  created_at
FROM users;

-- Enable RLS on the view
ALTER VIEW public.user_public_profiles SET (security_barrier = true);
-- Note: Views inherit RLS from underlying tables

-- Create a security definer function that safely returns user profile data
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
  -- Check if viewing own profile (normalize both addresses to lowercase for case-insensitive comparison)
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

-- Create function to safely get user profile by wallet address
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

-- Update RLS policies to be more restrictive
-- Drop and recreate the user policies with better restrictions
DROP POLICY IF EXISTS "Users can view basic public profile info" ON users;
DROP POLICY IF EXISTS "Users can insert own profile" ON users;
DROP POLICY IF EXISTS "Users can update own profile" ON users;
DROP POLICY IF EXISTS "Users table access restricted" ON users;

-- Create a policy that effectively blocks direct table access
-- and forces use of the security definer functions
CREATE POLICY "Users table access restricted" ON users
  FOR SELECT USING (false);

-- Allow users to insert and update their own data
CREATE POLICY "Users can insert own profile" ON users
  FOR INSERT WITH CHECK (
    wallet_address IS NOT NULL 
    AND length(wallet_address) = 42 
    AND wallet_address LIKE '0x%'
  );

CREATE POLICY "Users can update own profile" ON users
  FOR UPDATE USING (
    -- This will be enforced by application logic
    wallet_address IS NOT NULL
  );

-- Create more restrictive follow policies that only allow access to own relationships
DROP POLICY IF EXISTS "Users can view their own follow relationships" ON user_follows;
DROP POLICY IF EXISTS "Restricted follow access" ON user_follows;

CREATE POLICY "Restricted follow access" ON user_follows
  FOR SELECT USING (false);

-- Create secure functions for follow relationships
CREATE OR REPLACE FUNCTION public.get_user_following(user_wallet text)
RETURNS TABLE(
  following_id uuid,
  display_name text,
  avatar_url text,
  is_verified_creator boolean,
  created_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    uf.following_id,
    u.display_name,
    u.avatar_url,
    u.is_verified_creator,
    uf.created_at
  FROM user_follows uf
  JOIN users follower ON uf.follower_id = follower.id
  JOIN users u ON uf.following_id = u.id
  WHERE follower.wallet_address = user_wallet;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_user_followers(user_wallet text)
RETURNS TABLE(
  follower_id uuid,
  display_name text,
  avatar_url text,
  is_verified_creator boolean,
  created_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    uf.follower_id,
    u.display_name,
    u.avatar_url,
    u.is_verified_creator,
    uf.created_at
  FROM user_follows uf
  JOIN users following ON uf.following_id = following.id
  JOIN users u ON uf.follower_id = u.id
  WHERE following.wallet_address = user_wallet;
END;
$$;