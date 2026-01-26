-- Create launchpad_projects table for token presales and launches
-- This table stores all launchpad projects with their configuration, status, and raised amounts

CREATE TABLE IF NOT EXISTS public.launchpad_projects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Token Info
  token_name TEXT NOT NULL,
  token_symbol TEXT NOT NULL,
  token_description TEXT,
  token_logo_url TEXT,
  token_banner_url TEXT,
  token_address TEXT, -- Deployed token contract (null until deployed)
  total_supply NUMERIC NOT NULL,
  tokens_for_sale NUMERIC NOT NULL,
  
  -- Presale Configuration
  mode TEXT NOT NULL DEFAULT 'PRESALE' CHECK (mode IN ('PRESALE', 'DEGEN', 'ICO', 'IDO', 'TGE', 'FAIR_LAUNCH')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'upcoming', 'live', 'ended', 'cancelled', 'refunding')),
  soft_cap NUMERIC NOT NULL DEFAULT 0,
  hard_cap NUMERIC NOT NULL DEFAULT 0,
  min_contribution NUMERIC NOT NULL DEFAULT 0,
  max_contribution NUMERIC,
  token_price NUMERIC NOT NULL, -- Price per token in G
  
  -- Timing
  start_time TIMESTAMP WITH TIME ZONE,
  end_time TIMESTAMP WITH TIME ZONE,
  
  -- Progress
  raised_amount NUMERIC NOT NULL DEFAULT 0,
  participants_count INTEGER NOT NULL DEFAULT 0,
  
  -- Vesting Configuration (nullable)
  vesting_enabled BOOLEAN DEFAULT false,
  vesting_cliff_days INTEGER,
  vesting_duration_days INTEGER,
  tge_unlock_percent NUMERIC, -- Percentage unlocked at TGE (0-100)
  
  -- Whitelist Configuration
  whitelist_enabled BOOLEAN DEFAULT false,
  whitelist_addresses TEXT[] DEFAULT '{}',
  
  -- Listing Configuration
  listing_price NUMERIC, -- DEX listing price (null = no auto-list)
  liquidity_percent NUMERIC, -- Percentage of raised funds for liquidity
  
  -- Project Links
  website_url TEXT,
  twitter_url TEXT,
  telegram_url TEXT,
  discord_url TEXT,
  medium_url TEXT,
  
  -- Creator Info
  creator_wallet TEXT NOT NULL,
  creator_name TEXT,
  creator_avatar_url TEXT,
  
  -- Reputation & Verification
  reputation_score INTEGER DEFAULT 50 CHECK (reputation_score >= 0 AND reputation_score <= 100),
  is_verified BOOLEAN DEFAULT false,
  is_featured BOOLEAN DEFAULT false,
  
  -- Contract Reference
  factory_address TEXT, -- Which factory deployed this
  escrow_address TEXT, -- Escrow vault address
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.launchpad_projects ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Launchpad projects are viewable by everyone" 
ON public.launchpad_projects 
FOR SELECT 
USING (true);

CREATE POLICY "Creator can insert their own projects" 
ON public.launchpad_projects 
FOR INSERT 
WITH CHECK (true); -- Factory contract handles authorization

CREATE POLICY "Creator can update their own projects" 
ON public.launchpad_projects 
FOR UPDATE 
USING (
  creator_wallet = current_setting('request.jwt.claims', true)::json->>'wallet_address' OR
  creator_wallet = '0xC928E0e89F1267A5bd7bF900536884441D4b8E30' -- Admin fallback
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_launchpad_projects_status ON public.launchpad_projects(status);
CREATE INDEX IF NOT EXISTS idx_launchpad_projects_mode ON public.launchpad_projects(mode);
CREATE INDEX IF NOT EXISTS idx_launchpad_projects_creator ON public.launchpad_projects(creator_wallet);
CREATE INDEX IF NOT EXISTS idx_launchpad_projects_featured ON public.launchpad_projects(is_featured) WHERE is_featured = true;
CREATE INDEX IF NOT EXISTS idx_launchpad_projects_live ON public.launchpad_projects(status, start_time, end_time) WHERE status = 'live';

-- Timestamp trigger
CREATE TRIGGER update_launchpad_projects_updated_at
BEFORE UPDATE ON public.launchpad_projects
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Comments
COMMENT ON TABLE public.launchpad_projects IS 'Launchpad token presale projects with full configuration and status tracking';
COMMENT ON COLUMN public.launchpad_projects.mode IS 'Type of launch: PRESALE, DEGEN, ICO, IDO, TGE, FAIR_LAUNCH';
COMMENT ON COLUMN public.launchpad_projects.status IS 'Current project status: pending, upcoming, live, ended, cancelled, refunding';
COMMENT ON COLUMN public.launchpad_projects.reputation_score IS 'Project reputation score (0-100) based on creator history and verification';

-- Create launchpad_contributions table for tracking user investments
CREATE TABLE IF NOT EXISTS public.launchpad_contributions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.launchpad_projects(id) ON DELETE CASCADE,
  contributor_wallet TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  tokens_allocated NUMERIC NOT NULL DEFAULT 0,
  tokens_claimed NUMERIC NOT NULL DEFAULT 0,
  refunded BOOLEAN DEFAULT false,
  tx_hash TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Ensure unique contribution per user per project
  UNIQUE(project_id, contributor_wallet)
);

-- Enable RLS on contributions
ALTER TABLE public.launchpad_contributions ENABLE ROW LEVEL SECURITY;

-- Contribution policies
CREATE POLICY "Contributions are viewable by everyone" 
ON public.launchpad_contributions 
FOR SELECT 
USING (true);

CREATE POLICY "Users can insert their own contributions" 
ON public.launchpad_contributions 
FOR INSERT 
WITH CHECK (true); -- Contract handles validation

-- Indexes
CREATE INDEX IF NOT EXISTS idx_contributions_project ON public.launchpad_contributions(project_id);
CREATE INDEX IF NOT EXISTS idx_contributions_wallet ON public.launchpad_contributions(contributor_wallet);

-- Timestamp trigger for contributions
CREATE TRIGGER update_launchpad_contributions_updated_at
BEFORE UPDATE ON public.launchpad_contributions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Function to get projects with stats
CREATE OR REPLACE FUNCTION public.get_launchpad_projects(
  p_status TEXT DEFAULT NULL,
  p_mode TEXT DEFAULT NULL,
  p_featured_only BOOLEAN DEFAULT false,
  p_limit INTEGER DEFAULT 50
)
RETURNS TABLE(
  id UUID,
  token_name TEXT,
  token_symbol TEXT,
  token_description TEXT,
  token_logo_url TEXT,
  mode TEXT,
  status TEXT,
  soft_cap NUMERIC,
  hard_cap NUMERIC,
  token_price NUMERIC,
  start_time TIMESTAMP WITH TIME ZONE,
  end_time TIMESTAMP WITH TIME ZONE,
  raised_amount NUMERIC,
  participants_count INTEGER,
  vesting_enabled BOOLEAN,
  whitelist_enabled BOOLEAN,
  listing_price NUMERIC,
  creator_wallet TEXT,
  creator_name TEXT,
  reputation_score INTEGER,
  is_verified BOOLEAN,
  is_featured BOOLEAN,
  progress_percent NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    lp.id,
    lp.token_name,
    lp.token_symbol,
    lp.token_description,
    lp.token_logo_url,
    lp.mode,
    lp.status,
    lp.soft_cap,
    lp.hard_cap,
    lp.token_price,
    lp.start_time,
    lp.end_time,
    lp.raised_amount,
    lp.participants_count,
    lp.vesting_enabled,
    lp.whitelist_enabled,
    lp.listing_price,
    lp.creator_wallet,
    lp.creator_name,
    lp.reputation_score,
    lp.is_verified,
    lp.is_featured,
    CASE 
      WHEN lp.hard_cap > 0 THEN ROUND((lp.raised_amount / lp.hard_cap) * 100, 2)
      ELSE 0
    END as progress_percent
  FROM launchpad_projects lp
  WHERE 
    (p_status IS NULL OR lp.status = p_status)
    AND (p_mode IS NULL OR lp.mode = p_mode)
    AND (NOT p_featured_only OR lp.is_featured = true)
  ORDER BY 
    lp.is_featured DESC,
    CASE lp.status 
      WHEN 'live' THEN 1
      WHEN 'upcoming' THEN 2
      WHEN 'ended' THEN 3
      ELSE 4
    END,
    lp.start_time ASC
  LIMIT p_limit;
END;
$function$;
