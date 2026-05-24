-- Fix hero_slides RLS policy to allow INSERT
-- The policy needs WITH CHECK clause for INSERT operations

DROP POLICY IF EXISTS "Admins can manage hero slides" ON public.hero_slides;

CREATE POLICY "Admins can manage hero slides"
  ON public.hero_slides
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      INNER JOIN public.admin_wallets aw ON LOWER(u.wallet_address) = LOWER(aw.wallet_address)
      WHERE LOWER(u.wallet_address) = LOWER(current_setting('request.jwt.claim.wallet_address', true))
      AND (aw.privileges->>'platform_admin')::boolean = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      INNER JOIN public.admin_wallets aw ON LOWER(u.wallet_address) = LOWER(aw.wallet_address)
      WHERE LOWER(u.wallet_address) = LOWER(current_setting('request.jwt.claim.wallet_address', true))
      AND (aw.privileges->>'platform_admin')::boolean = true
    )
  );
