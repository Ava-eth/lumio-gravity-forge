-- Fix security issue: Remove public access to users table personal information
-- The users table currently allows public SELECT access which exposes personal information

-- First, drop the overly permissive policy that allows public access
DROP POLICY IF EXISTS "Limited users table access for functions" ON public.users;

-- Create a new, restrictive policy that only allows authenticated users to see their own data
CREATE POLICY "Users can view their own profile data only" 
ON public.users 
FOR SELECT 
TO authenticated
USING (id = auth.uid());

-- Note: Public access to user data is now handled through:
-- 1. The user_public_profiles view (for safe public data)
-- 2. Security definer functions like get_safe_user_profile() (for controlled access)
-- 3. The application uses useSecureUserData hooks that call these secure functions

-- This ensures personal information is protected while maintaining legitimate functionality