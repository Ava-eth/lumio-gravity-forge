
-- Bootcamp announcements table for admin-managed linear text banners
CREATE TABLE public.bootcamp_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'warning' CHECK (type IN ('warning', 'info', 'success', 'error')),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

ALTER TABLE public.bootcamp_announcements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read active announcements"
  ON public.bootcamp_announcements FOR SELECT USING (true);

CREATE POLICY "Admins can manage announcements"
  ON public.bootcamp_announcements FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.admin_wallets WHERE wallet_address = current_setting('request.jwt.claims', true)::json->>'sub')
  );
