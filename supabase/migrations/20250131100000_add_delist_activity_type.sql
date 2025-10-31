-- Add 'delist' activity type to the activities table
-- This allows tracking when NFTs are removed from marketplace listings

ALTER TABLE public.activities 
DROP CONSTRAINT IF EXISTS activities_activity_type_check;

-- Add new CHECK constraint that includes 'delist' activity type
ALTER TABLE public.activities 
ADD CONSTRAINT activities_activity_type_check 
CHECK (activity_type IN ('mint', 'list', 'sale', 'purchase', 'transfer', 'like', 'deploy', 'delist'));

-- Update comment explaining the activity types
COMMENT ON COLUMN public.activities.activity_type IS 
'Activity type: mint (NFT creation), list (listing for sale), sale (seller perspective), purchase (buyer perspective), transfer (ownership transfer), like (user engagement), deploy (contract deployment), delist (remove from marketplace)';
