-- Create upcoming_projects table
CREATE TABLE public.upcoming_projects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  mint_date TIMESTAMP WITH TIME ZONE,
  total_supply BIGINT,
  followers BIGINT DEFAULT 0,
  is_live BOOLEAN DEFAULT false,
  creator_wallet TEXT NOT NULL,
  contract_address TEXT,
  mint_price NUMERIC DEFAULT 0,
  currency TEXT DEFAULT 'ETH',
  social_links JSONB DEFAULT '{}',
  category TEXT,
  featured BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.upcoming_projects ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Upcoming projects are viewable by everyone" 
ON public.upcoming_projects 
FOR SELECT 
USING (true);

CREATE POLICY "Admin can create upcoming projects" 
ON public.upcoming_projects 
FOR INSERT 
WITH CHECK (creator_wallet = '0xC928E0e89F1267A5bd7bF900536884441D4b8E30');

CREATE POLICY "Admin can update upcoming projects" 
ON public.upcoming_projects 
FOR UPDATE 
USING (creator_wallet = '0xC928E0e89F1267A5bd7bF900536884441D4b8E30');

CREATE POLICY "Admin can delete upcoming projects" 
ON public.upcoming_projects 
FOR DELETE 
USING (creator_wallet = '0xC928E0e89F1267A5bd7bF900536884441D4b8E30');

-- Create trigger for timestamps
CREATE TRIGGER update_upcoming_projects_updated_at
BEFORE UPDATE ON public.upcoming_projects
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create admin_wallets table for special privileges
CREATE TABLE public.admin_wallets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  wallet_address TEXT NOT NULL UNIQUE,
  privileges JSONB DEFAULT '{"deploy_free": true, "manage_upcoming": true}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS for admin_wallets
ALTER TABLE public.admin_wallets ENABLE ROW LEVEL SECURITY;

-- Admin wallets are readable by everyone (for privilege checks)
CREATE POLICY "Admin wallets are viewable by everyone" 
ON public.admin_wallets 
FOR SELECT 
USING (true);

-- Insert the admin wallet
INSERT INTO public.admin_wallets (wallet_address, privileges) 
VALUES ('0xC928E0e89F1267A5bd7bF900536884441D4b8E30', '{"deploy_free": true, "manage_upcoming": true, "platform_admin": true}');

-- Create index for performance
CREATE INDEX idx_upcoming_projects_creator ON public.upcoming_projects(creator_wallet);
CREATE INDEX idx_upcoming_projects_featured ON public.upcoming_projects(featured);
CREATE INDEX idx_admin_wallets_address ON public.admin_wallets(wallet_address);