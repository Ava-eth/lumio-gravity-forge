-- Add 'follow' to allowed activity types in activities table
ALTER TABLE activities
DROP CONSTRAINT IF EXISTS activities_activity_type_check;

ALTER TABLE activities
ADD CONSTRAINT activities_activity_type_check 
CHECK (
  activity_type IN (
    'mint',
    'list', 
    'delist',
    'sale',
    'purchase',
    'transfer',
    'like',
    'deploy',
    'auction_start',
    'auction_bid',
    'auction_completed',
    'follow'  -- Added for user follow tracking
  )
);
