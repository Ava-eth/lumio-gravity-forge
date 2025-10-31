-- Enhance upcoming_projects table with additional features
-- Add any missing columns and improve indexes

-- Add minted_count column to track how many have been minted
ALTER TABLE public.upcoming_projects 
ADD COLUMN IF NOT EXISTS minted_count BIGINT DEFAULT 0;

-- Ensure social_links column exists with proper type
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'upcoming_projects' AND column_name = 'social_links'
  ) THEN
    ALTER TABLE public.upcoming_projects ADD COLUMN social_links JSONB DEFAULT '{}';
  END IF;
END $$;

-- Add views_count for analytics (future use)
ALTER TABLE public.upcoming_projects 
ADD COLUMN IF NOT EXISTS views_count BIGINT DEFAULT 0;

-- Create index for performance on commonly queried fields
CREATE INDEX IF NOT EXISTS idx_upcoming_projects_mint_date ON public.upcoming_projects(mint_date);
CREATE INDEX IF NOT EXISTS idx_upcoming_projects_is_live ON public.upcoming_projects(is_live);
CREATE INDEX IF NOT EXISTS idx_upcoming_projects_category ON public.upcoming_projects(category);

-- Add comment explaining the table
COMMENT ON TABLE public.upcoming_projects IS 'Stores upcoming NFT mint events and launchpad projects. Used on homepage to showcase upcoming drops.';

-- Add comments for key columns
COMMENT ON COLUMN public.upcoming_projects.featured IS 'Featured projects appear first in the carousel';
COMMENT ON COLUMN public.upcoming_projects.is_live IS 'True when minting is currently active';
COMMENT ON COLUMN public.upcoming_projects.followers IS 'Number of users following this project';
COMMENT ON COLUMN public.upcoming_projects.social_links IS 'JSON object containing twitter, discord, website URLs';
COMMENT ON COLUMN public.upcoming_projects.minted_count IS 'Number of NFTs minted so far (updated via contract sync)';
COMMENT ON COLUMN public.upcoming_projects.views_count IS 'Number of times project detail was viewed';
