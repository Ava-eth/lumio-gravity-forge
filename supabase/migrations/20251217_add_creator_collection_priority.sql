-- Add priority fields for creator profiles and collections page
-- This extends the priority system from Live page to Creators and Collections pages

-- Add creator_profile_priority to users table
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS creator_profile_priority INTEGER DEFAULT 0;

-- Add collection_page_priority to user_contracts table (separate from display_priority for Live page)
ALTER TABLE user_contracts 
ADD COLUMN IF NOT EXISTS collection_page_priority INTEGER DEFAULT 0;

-- Create index for efficient creator sorting
CREATE INDEX IF NOT EXISTS idx_users_creator_priority 
ON users(creator_profile_priority DESC, created_at DESC)
WHERE creator_profile_priority > 0;

-- Create index for efficient collection page sorting
CREATE INDEX IF NOT EXISTS idx_user_contracts_collection_priority 
ON user_contracts(collection_page_priority DESC, deployed_at DESC)
WHERE is_public = true AND collection_page_priority > 0;

-- Add comments
COMMENT ON COLUMN users.creator_profile_priority IS 'Priority for displaying creators on Creators page. 1000+ = Official, 100-999 = Featured, 0-99 = Community';
COMMENT ON COLUMN user_contracts.collection_page_priority IS 'Priority for displaying collections on Collections marketplace page. 1000+ = Official, 100-999 = Featured, 0-99 = Community';

-- Grant permissions (admins can update, everyone can read)
-- RLS policies inherit from existing table policies
