-- Add Discord fields to users table
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS discord_username TEXT,
ADD COLUMN IF NOT EXISTS discord_id TEXT UNIQUE;

-- Create index for faster Discord ID lookups
CREATE INDEX IF NOT EXISTS idx_users_discord_id ON users(discord_id);

-- Add comment
COMMENT ON COLUMN users.discord_username IS 'Discord username with discriminator (e.g., username#1234)';
COMMENT ON COLUMN users.discord_id IS 'Unique Discord user ID';