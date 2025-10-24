-- Add spotlight columns to user_contracts table
ALTER TABLE user_contracts 
ADD COLUMN IF NOT EXISTS is_spotlight boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS spotlight_priority integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS spotlight_url text,
ADD COLUMN IF NOT EXISTS spotlight_action text DEFAULT 'view_creator';

-- Create index for faster spotlight queries
CREATE INDEX IF NOT EXISTS idx_user_contracts_spotlight 
ON user_contracts(is_spotlight, spotlight_priority DESC) 
WHERE is_spotlight = true;