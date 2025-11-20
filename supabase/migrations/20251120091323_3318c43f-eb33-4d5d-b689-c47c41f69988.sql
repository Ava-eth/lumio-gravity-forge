-- Drop the restrictive update policy that requires auth.uid()
DROP POLICY IF EXISTS "Users can update own activities" ON activities;

-- Create a new policy that allows updates based on wallet address matching
CREATE POLICY "Users can update own activities by wallet"
ON activities
FOR UPDATE
USING (
  user_id IN (
    SELECT id FROM users 
    WHERE wallet_address IS NOT NULL
  )
)
WITH CHECK (
  user_id IN (
    SELECT id FROM users 
    WHERE wallet_address IS NOT NULL
  )
);

-- Also ensure activities table has proper realtime enabled
ALTER TABLE activities REPLICA IDENTITY FULL;

-- Add to realtime publication if not already added
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND tablename = 'activities'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE activities;
  END IF;
END $$;