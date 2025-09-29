-- Fix admin_wallets security issue: restrict access to authenticated admins only
DROP POLICY IF EXISTS "Admin wallets are viewable by everyone" ON public.admin_wallets;

CREATE POLICY "Only authenticated admins can view admin wallets" 
ON public.admin_wallets 
FOR SELECT 
TO authenticated 
USING (
  EXISTS (
    SELECT 1 FROM public.admin_wallets aw 
    JOIN public.users u ON u.wallet_address = aw.wallet_address 
    WHERE u.id = auth.uid() 
    AND (aw.privileges ->> 'platform_admin')::boolean = true
  )
);

-- Create a secure function to get verified creators (public data only)
CREATE OR REPLACE FUNCTION public.get_verified_creators()
RETURNS TABLE(
  id uuid,
  wallet_address text,
  display_name text,
  avatar_url text,
  banner_url text,
  bio text,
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
    u.id,
    u.wallet_address,
    u.display_name,
    u.avatar_url,
    u.banner_url,
    u.bio,
    u.is_verified_creator,
    u.created_at
  FROM users u
  WHERE u.is_verified_creator = true
  ORDER BY u.created_at DESC;
END;
$$;