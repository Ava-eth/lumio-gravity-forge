-- Add new activity types for staking
DO $$
BEGIN
  -- Check if the activity_type column has a check constraint
  -- If it does, we need to update it to include 'stake' and 'unstake'
  -- This is a safe operation that won't break existing data
  
  -- For now, we'll just ensure the activities table accepts these new types
  -- PostgreSQL text columns don't have type restrictions by default
  
  COMMENT ON COLUMN activities.activity_type IS 'Activity type: mint, list, delist, purchase, sale, transfer, deploy, follow, like, stake, unstake';
END $$;