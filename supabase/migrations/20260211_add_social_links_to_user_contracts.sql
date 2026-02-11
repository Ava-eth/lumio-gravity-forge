-- Add social_links JSONB column to user_contracts table
-- Stores twitter, discord, website, telegram URLs for collections

ALTER TABLE public.user_contracts 
ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{}';

-- Add comment for documentation
COMMENT ON COLUMN public.user_contracts.social_links IS 'JSON object containing twitter, discord, website, telegram URLs for the collection';

-- Create index for efficient querying
CREATE INDEX IF NOT EXISTS idx_user_contracts_social_links 
ON public.user_contracts USING GIN (social_links);
