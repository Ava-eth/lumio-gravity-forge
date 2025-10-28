-- Add onboarding dismissed field to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS dismissed_onboarding BOOLEAN DEFAULT false;

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_users_dismissed_onboarding ON users(dismissed_onboarding);