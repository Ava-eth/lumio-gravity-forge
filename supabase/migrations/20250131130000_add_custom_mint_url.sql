-- Add custom_mint_url column to upcoming_projects table
-- This allows admins to set a custom URL for the mint button instead of the default /live/:contractAddress

ALTER TABLE public.upcoming_projects 
ADD COLUMN IF NOT EXISTS custom_mint_url TEXT;

-- Add comment for documentation
COMMENT ON COLUMN public.upcoming_projects.custom_mint_url IS 
'Custom mint page URL. If provided, this URL will be used instead of /live/:contractAddress for the mint button.';
