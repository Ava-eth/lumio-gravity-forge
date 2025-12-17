-- Update get_verified_creators function to include priority sorting

-- Drop the existing function first since we're changing the return type
DROP FUNCTION IF EXISTS public.get_verified_creators();

CREATE OR REPLACE FUNCTION public.get_verified_creators()
RETURNS TABLE(
  id uuid,
  wallet_address text,
  display_name text,
  avatar_url text,
  banner_url text,
  bio text,
  is_verified_creator boolean,
  creator_profile_priority integer,
  created_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    u.id,
    u.wallet_address,
    u.display_name,
    u.avatar_url,
    u.banner_url,
    u.bio,
    u.is_verified_creator,
    COALESCE(u.creator_profile_priority, 0) as creator_profile_priority,
    u.created_at
  FROM users u
  WHERE u.is_verified_creator = true
  ORDER BY 
    COALESCE(u.creator_profile_priority, 0) DESC,  -- Highest priority first (1000+ official, 100-999 featured, 0-99 community)
    u.created_at DESC;                              -- Then by creation date
END;
$$;

-- Add comment
COMMENT ON FUNCTION public.get_verified_creators IS 'Returns verified creators sorted by priority (1000+ official, 100-999 featured, 0-99 community), then by creation date';
