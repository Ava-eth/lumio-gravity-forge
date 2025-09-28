-- Fix foreign key relationships for user_follows table
-- Add proper foreign key constraints to user_follows table
ALTER TABLE public.user_follows 
DROP CONSTRAINT IF EXISTS user_follows_follower_id_fkey,
DROP CONSTRAINT IF EXISTS user_follows_following_id_fkey;

-- Add foreign key constraints
ALTER TABLE public.user_follows 
ADD CONSTRAINT user_follows_follower_id_fkey 
FOREIGN KEY (follower_id) REFERENCES public.users(id) ON DELETE CASCADE,
ADD CONSTRAINT user_follows_following_id_fkey 
FOREIGN KEY (following_id) REFERENCES public.users(id) ON DELETE CASCADE;