-- Revert privacy settings to be more open by default
UPDATE users SET privacy_settings = '{
  "show_wallet_address": true,
  "show_bio": true,
  "show_social_links": true,
  "show_nft_collection": true,
  "show_activity": true,
  "profile_visibility": "public"
}'::jsonb WHERE privacy_settings IS NOT NULL;

-- Update default privacy settings for new users
ALTER TABLE users ALTER COLUMN privacy_settings SET DEFAULT '{
  "show_wallet_address": true,
  "show_bio": true,
  "show_social_links": true,
  "show_nft_collection": true,
  "show_activity": true,
  "profile_visibility": "public"
}'::jsonb;

-- Make users table more accessible (but still secure)
DROP POLICY IF EXISTS "Users can view their own profile data only" ON users;

CREATE POLICY "Public profiles with privacy controls"
ON users FOR SELECT
USING (
  -- Always allow viewing if profile is public
  (privacy_settings ->> 'profile_visibility') = 'public'
  OR 
  -- Or if it's the user's own profile
  id = auth.uid()
);