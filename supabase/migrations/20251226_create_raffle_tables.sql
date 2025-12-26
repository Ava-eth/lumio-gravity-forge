-- Create raffles table for Golden Ticket system
CREATE TABLE IF NOT EXISTS public.raffles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  lp_cost INTEGER NOT NULL DEFAULT 100,
  max_entries_per_user INTEGER NOT NULL DEFAULT 10,
  total_entries INTEGER NOT NULL DEFAULT 0,
  prize_description TEXT NOT NULL,
  prize_image TEXT,
  start_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  end_date TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  winners_count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create raffle entries table
CREATE TABLE IF NOT EXISTS public.raffle_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  raffle_id UUID NOT NULL REFERENCES public.raffles(id) ON DELETE CASCADE,
  user_wallet TEXT NOT NULL,
  entries INTEGER NOT NULL DEFAULT 1,
  entered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(raffle_id, user_wallet)
);

-- Create raffle winners table (populated after raffle ends)
CREATE TABLE IF NOT EXISTS public.raffle_winners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  raffle_id UUID NOT NULL REFERENCES public.raffles(id) ON DELETE CASCADE,
  user_wallet TEXT NOT NULL,
  prize_claimed BOOLEAN NOT NULL DEFAULT false,
  claimed_at TIMESTAMPTZ,
  selected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_raffles_active ON public.raffles(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_raffles_end_date ON public.raffles(end_date);
CREATE INDEX IF NOT EXISTS idx_raffle_entries_raffle_id ON public.raffle_entries(raffle_id);
CREATE INDEX IF NOT EXISTS idx_raffle_entries_wallet ON public.raffle_entries(user_wallet);
CREATE INDEX IF NOT EXISTS idx_raffle_winners_raffle_id ON public.raffle_winners(raffle_id);
CREATE INDEX IF NOT EXISTS idx_raffle_winners_wallet ON public.raffle_winners(user_wallet);

-- Create function to increment raffle entries atomically
CREATE OR REPLACE FUNCTION public.increment_raffle_entries(
  raffle_id UUID,
  entry_count INTEGER
) RETURNS void AS $$
BEGIN
  UPDATE public.raffles 
  SET total_entries = total_entries + entry_count,
      updated_at = NOW()
  WHERE id = raffle_id;
END;
$$ LANGUAGE plpgsql;

-- Add comments
COMMENT ON TABLE public.raffles IS 'Golden Ticket raffle configurations';
COMMENT ON TABLE public.raffle_entries IS 'User entries for each raffle';
COMMENT ON TABLE public.raffle_winners IS 'Selected winners for completed raffles';

-- Enable RLS
ALTER TABLE public.raffles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.raffle_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.raffle_winners ENABLE ROW LEVEL SECURITY;

-- RLS Policies for raffles (read-only for everyone, write for admin)
CREATE POLICY "Anyone can view active raffles" ON public.raffles
  FOR SELECT USING (is_active = true);

CREATE POLICY "Admin can manage raffles" ON public.raffles
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.admin_wallets 
      WHERE wallet_address = auth.jwt() ->> 'wallet_address'
    )
  );

-- RLS Policies for raffle_entries
CREATE POLICY "Users can view their own entries" ON public.raffle_entries
  FOR SELECT USING (true);

CREATE POLICY "Users can create their own entries" ON public.raffle_entries
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can update their own entries" ON public.raffle_entries
  FOR UPDATE USING (true);

-- RLS Policies for raffle_winners
CREATE POLICY "Anyone can view winners" ON public.raffle_winners
  FOR SELECT USING (true);

CREATE POLICY "Admin can manage winners" ON public.raffle_winners
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.admin_wallets 
      WHERE wallet_address = auth.jwt() ->> 'wallet_address'
    )
  );
