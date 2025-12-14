-- Fix upcoming_projects RLS policies to use admin_wallets table instead of hardcoded wallet

-- Drop existing policies
DROP POLICY IF EXISTS "Admin can create upcoming projects" ON public.upcoming_projects;
DROP POLICY IF EXISTS "Admin can update upcoming projects" ON public.upcoming_projects;
DROP POLICY IF EXISTS "Admin can delete upcoming projects" ON public.upcoming_projects;

-- Create new policies that check admin_wallets table
CREATE POLICY "Admins can create upcoming projects"
  ON public.upcoming_projects
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM admin_wallets
      WHERE wallet_address IS NOT NULL
      AND ((privileges ->> 'platform_admin')::boolean = true)
    )
  );

CREATE POLICY "Admins can update upcoming projects"
  ON public.upcoming_projects
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM admin_wallets
      WHERE wallet_address IS NOT NULL
      AND ((privileges ->> 'platform_admin')::boolean = true)
    )
  );

CREATE POLICY "Admins can delete upcoming projects"
  ON public.upcoming_projects
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM admin_wallets
      WHERE wallet_address IS NOT NULL
      AND ((privileges ->> 'platform_admin')::boolean = true)
    )
  );
