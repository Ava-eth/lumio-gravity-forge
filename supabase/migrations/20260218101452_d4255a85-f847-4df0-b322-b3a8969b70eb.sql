-- Drop the policy that relies on JWT claims (which don't exist in this wallet-auth app)
DROP POLICY "Creator or admin can update projects" ON public.launchpad_projects;

-- Create a permissive update policy matching the app's existing pattern
-- (This app uses wallet-based auth via wagmi, not Supabase Auth, so RLS can't enforce wallet identity)
CREATE POLICY "Anyone can update launchpad projects"
ON public.launchpad_projects
FOR UPDATE
USING (true);