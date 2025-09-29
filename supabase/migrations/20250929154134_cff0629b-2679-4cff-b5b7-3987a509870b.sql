-- Add privacy settings to users table
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS privacy_settings JSONB DEFAULT '{
  "show_wallet_address": false,
  "show_bio": true,
  "show_social_links": true,
  "show_nft_collection": true,
  "show_activity": false,
  "profile_visibility": "public"
}'::jsonb;

-- Update existing users to have default privacy settings
UPDATE public.users 
SET privacy_settings = '{
  "show_wallet_address": false,
  "show_bio": true,
  "show_social_links": true,
  "show_nft_collection": true,
  "show_activity": false,
  "profile_visibility": "public"
}'::jsonb
WHERE privacy_settings IS NULL;

-- Create function to get user profile with privacy controls
CREATE OR REPLACE FUNCTION public.get_user_profile_with_privacy(
  target_wallet text,
  viewer_wallet text DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_user users%ROWTYPE;
  is_own_profile boolean := false;
  result JSON;
BEGIN
  -- Get target user
  SELECT * INTO target_user
  FROM users
  WHERE wallet_address = target_wallet;
  
  IF target_user.id IS NULL THEN
    RETURN NULL;
  END IF;
  
  -- Check if viewing own profile
  IF viewer_wallet IS NOT NULL AND viewer_wallet = target_wallet THEN
    is_own_profile := true;
  END IF;
  
  -- If own profile, return full data
  IF is_own_profile THEN
    SELECT to_json(target_user) INTO result;
    RETURN result;
  END IF;
  
  -- Check profile visibility
  IF (target_user.privacy_settings ->> 'profile_visibility') = 'private' THEN
    RETURN json_build_object(
      'id', target_user.id,
      'display_name', target_user.display_name,
      'is_verified_creator', target_user.is_verified_creator,
      'profile_visibility', 'private'
    );
  END IF;
  
  -- Build public profile based on privacy settings
  result := json_build_object(
    'id', target_user.id,
    'display_name', target_user.display_name,
    'avatar_url', target_user.avatar_url,
    'is_verified_creator', target_user.is_verified_creator,
    'created_at', target_user.created_at
  );
  
  -- Add optional fields based on privacy settings
  IF (target_user.privacy_settings ->> 'show_wallet_address')::boolean = true THEN
    result := result || json_build_object('wallet_address', target_user.wallet_address);
  END IF;
  
  IF (target_user.privacy_settings ->> 'show_bio')::boolean = true THEN
    result := result || json_build_object('bio', target_user.bio);
  END IF;
  
  IF (target_user.privacy_settings ->> 'show_social_links')::boolean = true THEN
    result := result || json_build_object(
      'website_url', target_user.website_url,
      'twitter_url', target_user.twitter_url,
      'instagram_url', target_user.instagram_url,
      'banner_url', target_user.banner_url
    );
  END IF;
  
  -- Add privacy settings (for UI to know what's hidden)
  result := result || json_build_object('privacy_settings', target_user.privacy_settings);
  
  RETURN result;
END;
$$;

-- Create function to get user's NFTs with privacy controls
CREATE OR REPLACE FUNCTION public.get_user_nfts_with_privacy(
  target_wallet text,
  viewer_wallet text DEFAULT NULL
)
RETURNS TABLE(
  id uuid,
  name text,
  description text,
  image_url text,
  price numeric,
  is_listed boolean,
  created_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_user users%ROWTYPE;
  is_own_profile boolean := false;
BEGIN
  -- Get target user
  SELECT * INTO target_user
  FROM users u
  WHERE u.wallet_address = target_wallet;
  
  IF target_user.id IS NULL THEN
    RETURN;
  END IF;
  
  -- Check if viewing own profile
  IF viewer_wallet IS NOT NULL AND viewer_wallet = target_wallet THEN
    is_own_profile := true;
  END IF;
  
  -- If own profile or NFT collection is public, return NFTs
  IF is_own_profile OR (target_user.privacy_settings ->> 'show_nft_collection')::boolean = true THEN
    RETURN QUERY
    SELECT 
      n.id,
      n.name,
      n.description,
      n.image_url,
      n.price,
      n.is_listed,
      n.created_at
    FROM nfts n
    WHERE n.owner_id = target_user.id
    ORDER BY n.created_at DESC;
  END IF;
END;
$$;

-- Create function to get user activities with privacy controls
CREATE OR REPLACE FUNCTION public.get_user_activities_with_privacy(
  target_wallet text,
  viewer_wallet text DEFAULT NULL
)
RETURNS TABLE(
  id uuid,
  activity_type text,
  created_at timestamp with time zone,
  nft_name text,
  price numeric,
  currency text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_user users%ROWTYPE;
  is_own_profile boolean := false;
BEGIN
  -- Get target user
  SELECT * INTO target_user
  FROM users u
  WHERE u.wallet_address = target_wallet;
  
  IF target_user.id IS NULL THEN
    RETURN;
  END IF;
  
  -- Check if viewing own profile
  IF viewer_wallet IS NOT NULL AND viewer_wallet = target_wallet THEN
    is_own_profile := true;
  END IF;
  
  -- If own profile or activity is public, return activities
  IF is_own_profile OR (target_user.privacy_settings ->> 'show_activity')::boolean = true THEN
    RETURN QUERY
    SELECT 
      a.id,
      a.activity_type,
      a.created_at,
      n.name as nft_name,
      a.price,
      a.currency
    FROM activities a
    LEFT JOIN nfts n ON a.nft_id = n.id
    WHERE a.user_id = target_user.id
    ORDER BY a.created_at DESC
    LIMIT 50;
  END IF;
END;
$$;