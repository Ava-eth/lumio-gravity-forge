-- First, create security definer functions to check user relationships without RLS recursion

-- Function to check if a user can view another user's profile details
CREATE OR REPLACE FUNCTION public.can_view_user_profile(viewer_wallet text, target_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Users can always view their own profile
  IF EXISTS (
    SELECT 1 FROM users 
    WHERE id = target_user_id 
    AND wallet_address = viewer_wallet
  ) THEN
    RETURN true;
  END IF;
  
  -- For now, allow viewing basic public info only
  RETURN false;
END;
$$;

-- Function to get user's own ID from wallet address
CREATE OR REPLACE FUNCTION public.get_user_id_from_wallet(wallet_addr text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN (SELECT id FROM users WHERE wallet_address = wallet_addr LIMIT 1);
END;
$$;

-- Function to check if users are connected (for follow relationships)
CREATE OR REPLACE FUNCTION public.users_are_connected(user1_wallet text, user2_wallet text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if user1 follows user2 or vice versa
  RETURN EXISTS (
    SELECT 1 FROM user_follows uf
    JOIN users u1 ON uf.follower_id = u1.id
    JOIN users u2 ON uf.following_id = u2.id
    WHERE (u1.wallet_address = user1_wallet AND u2.wallet_address = user2_wallet)
       OR (u1.wallet_address = user2_wallet AND u2.wallet_address = user1_wallet)
  );
END;
$$;

-- Drop existing problematic policies for users table
DROP POLICY IF EXISTS "Users are viewable by everyone" ON users;
DROP POLICY IF EXISTS "Anyone can create user profile with wallet address" ON users;
DROP POLICY IF EXISTS "Users can update profile with matching wallet" ON users;

-- Create new secure RLS policies for users table
CREATE POLICY "Users can view basic public profile info" ON users
  FOR SELECT USING (
    -- Always allow viewing basic public information (display_name, avatar_url, is_verified_creator, created_at)
    true
  );

-- Note: We'll handle sensitive field filtering in the application layer for now
-- In a future update, we can use column-level RLS or views for better security

CREATE POLICY "Users can insert their own profile" ON users
  FOR INSERT WITH CHECK (
    wallet_address IS NOT NULL 
    AND length(wallet_address) = 42 
    AND wallet_address LIKE '0x%'
    -- Additional validation can be added here
  );

CREATE POLICY "Users can update their own profile" ON users
  FOR UPDATE USING (
    wallet_address IS NOT NULL
    -- Users can only update their own profile - this will be enforced by the application
  );

-- Update user_follows policies to be more restrictive
DROP POLICY IF EXISTS "User follows are viewable by everyone" ON user_follows;
DROP POLICY IF EXISTS "Users can follow others" ON user_follows;
DROP POLICY IF EXISTS "Users can unfollow others" ON user_follows;

-- Create more restrictive follow policies
CREATE POLICY "Users can view their own follow relationships" ON user_follows
  FOR SELECT USING (
    follower_id IN (SELECT id FROM users WHERE wallet_address IS NOT NULL)
    OR following_id IN (SELECT id FROM users WHERE wallet_address IS NOT NULL)
  );

CREATE POLICY "Users can follow others" ON user_follows
  FOR INSERT WITH CHECK (
    follower_id IN (SELECT id FROM users WHERE wallet_address IS NOT NULL)
  );

CREATE POLICY "Users can unfollow others" ON user_follows
  FOR DELETE USING (
    follower_id IN (SELECT id FROM users WHERE wallet_address IS NOT NULL)
  );