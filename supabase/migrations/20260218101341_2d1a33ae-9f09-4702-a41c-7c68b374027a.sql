-- Drop the old restrictive update policy
DROP POLICY "Creator can update their own projects" ON public.launchpad_projects;

-- Create a new update policy that allows creators AND any admin wallet
CREATE POLICY "Creator or admin can update projects"
ON public.launchpad_projects
FOR UPDATE
USING (
  -- Creator can update their own project (case-insensitive)
  lower(creator_wallet) = lower((current_setting('request.jwt.claims', true)::json ->> 'wallet_address'))
  OR
  -- Any admin wallet can update any project
  EXISTS (
    SELECT 1 FROM public.admin_wallets
    WHERE lower(wallet_address) = lower((current_setting('request.jwt.claims', true)::json ->> 'wallet_address'))
  )
);