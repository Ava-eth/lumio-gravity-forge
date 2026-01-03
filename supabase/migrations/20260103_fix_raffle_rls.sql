-- =====================================================
-- FIX RAFFLE RLS - Allow INSERT for authenticated/anon
-- The admin check via JWT doesn't work with anon key
-- =====================================================

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Admin can manage raffles" ON public.raffles;
DROP POLICY IF EXISTS "Anyone can view active raffles" ON public.raffles;

-- Allow anyone to view all raffles (not just active ones for admin)
CREATE POLICY "Anyone can view raffles" ON public.raffles
  FOR SELECT USING (true);

-- Allow INSERT for anyone (admin panel uses anon key)
CREATE POLICY "Allow raffle creation" ON public.raffles
  FOR INSERT WITH CHECK (true);

-- Allow UPDATE for anyone (admin panel uses anon key)
CREATE POLICY "Allow raffle updates" ON public.raffles
  FOR UPDATE USING (true) WITH CHECK (true);

-- Allow DELETE for anyone (admin panel uses anon key)  
CREATE POLICY "Allow raffle deletion" ON public.raffles
  FOR DELETE USING (true);

-- Same for raffle_winners
DROP POLICY IF EXISTS "Admin can manage winners" ON public.raffle_winners;

CREATE POLICY "Allow winner management" ON public.raffle_winners
  FOR ALL USING (true) WITH CHECK (true);

-- Grant permissions
GRANT ALL ON public.raffles TO authenticated, anon;
GRANT ALL ON public.raffle_entries TO authenticated, anon;
GRANT ALL ON public.raffle_winners TO authenticated, anon;
