-- =====================================================
-- CLEAN UP RAFFLE TABLES FOR LP-BASED SYSTEM
-- Remove unused NFT-based columns, keep only LP raffle columns
-- =====================================================

-- =====================================================
-- RAFFLES TABLE - Drop unused columns
-- =====================================================

-- Drop NFT-based columns (not used in LP raffle)
-- Use CASCADE to handle any dependencies (generated columns, etc.)
ALTER TABLE public.raffles DROP COLUMN IF EXISTS prize_pool CASCADE;
ALTER TABLE public.raffles DROP COLUMN IF EXISTS ticket_collection_address CASCADE;
ALTER TABLE public.raffles DROP COLUMN IF EXISTS ticket_collection_name CASCADE;
ALTER TABLE public.raffles DROP COLUMN IF EXISTS ticket_mint_price CASCADE;
ALTER TABLE public.raffles DROP COLUMN IF EXISTS total_tickets_minted CASCADE;
ALTER TABLE public.raffles DROP COLUMN IF EXISTS mint_link CASCADE;
ALTER TABLE public.raffles DROP COLUMN IF EXISTS galxe_quest_link CASCADE;
ALTER TABLE public.raffles DROP COLUMN IF EXISTS discord_link CASCADE;
ALTER TABLE public.raffles DROP COLUMN IF EXISTS twitter_link CASCADE;
ALTER TABLE public.raffles DROP COLUMN IF EXISTS winner_announcement_date CASCADE;
ALTER TABLE public.raffles DROP COLUMN IF EXISTS unique_participants CASCADE;
ALTER TABLE public.raffles DROP COLUMN IF EXISTS ticket_image_url CASCADE;

-- Drop old column names (from original migration)
ALTER TABLE public.raffles DROP COLUMN IF EXISTS name;
ALTER TABLE public.raffles DROP COLUMN IF EXISTS lp_cost;
ALTER TABLE public.raffles DROP COLUMN IF EXISTS max_entries_per_user;
ALTER TABLE public.raffles DROP COLUMN IF EXISTS prize_image;
ALTER TABLE public.raffles DROP COLUMN IF EXISTS is_active;
ALTER TABLE public.raffles DROP COLUMN IF EXISTS winners_count;

-- Ensure all required LP raffle columns exist
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS prize_description TEXT;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS banner_image_url TEXT;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS prize_image_url TEXT;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS lp_cost_per_ticket INTEGER DEFAULT 50;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS g_token_prize NUMERIC(10,2);
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS custom_prize TEXT;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS max_tickets_per_user INTEGER DEFAULT 100;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS total_lp_spent INTEGER DEFAULT 0;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS total_entries INTEGER DEFAULT 0;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS start_date TIMESTAMPTZ;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS end_date TIMESTAMPTZ;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'upcoming';
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS winner_wallet TEXT;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS winner_ticket_count INTEGER;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS claim_status TEXT DEFAULT 'pending';
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS claim_deadline TIMESTAMPTZ;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS processing_started_at TIMESTAMPTZ;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS admin_notes TEXT;
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- =====================================================
-- RAFFLE_ENTRIES TABLE - Clean up
-- =====================================================

-- Drop old columns
ALTER TABLE public.raffle_entries DROP COLUMN IF EXISTS entries;
ALTER TABLE public.raffle_entries DROP COLUMN IF EXISTS entered_at;

-- Ensure required columns exist
ALTER TABLE public.raffle_entries ADD COLUMN IF NOT EXISTS raffle_id UUID;
ALTER TABLE public.raffle_entries ADD COLUMN IF NOT EXISTS user_wallet TEXT;
ALTER TABLE public.raffle_entries ADD COLUMN IF NOT EXISTS ticket_count INTEGER DEFAULT 0;
ALTER TABLE public.raffle_entries ADD COLUMN IF NOT EXISTS last_checked_at TIMESTAMPTZ;
ALTER TABLE public.raffle_entries ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.raffle_entries ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- =====================================================
-- RAFFLE_WINNERS TABLE - Clean up  
-- =====================================================

-- Drop old columns
ALTER TABLE public.raffle_winners DROP COLUMN IF EXISTS prize_claimed;
ALTER TABLE public.raffle_winners DROP COLUMN IF EXISTS claimed_at;
ALTER TABLE public.raffle_winners DROP COLUMN IF EXISTS selected_at;
ALTER TABLE public.raffle_winners DROP COLUMN IF EXISTS won_at;

-- Ensure required columns exist
ALTER TABLE public.raffle_winners ADD COLUMN IF NOT EXISTS raffle_id UUID;
ALTER TABLE public.raffle_winners ADD COLUMN IF NOT EXISTS winner_wallet TEXT;
ALTER TABLE public.raffle_winners ADD COLUMN IF NOT EXISTS winner_name TEXT;
ALTER TABLE public.raffle_winners ADD COLUMN IF NOT EXISTS ticket_count INTEGER;
ALTER TABLE public.raffle_winners ADD COLUMN IF NOT EXISTS total_entries INTEGER;
ALTER TABLE public.raffle_winners ADD COLUMN IF NOT EXISTS prize_description TEXT;
ALTER TABLE public.raffle_winners ADD COLUMN IF NOT EXISTS prize_share NUMERIC(10,2);
ALTER TABLE public.raffle_winners ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

-- =====================================================
-- DROP LP_RAFFLE_TICKETS IF EXISTS (merged into raffle_entries)
-- Actually keep it for detailed LP transaction tracking
-- =====================================================

-- Ensure lp_raffle_tickets has proper structure
ALTER TABLE public.lp_raffle_tickets ADD COLUMN IF NOT EXISTS raffle_id UUID;
ALTER TABLE public.lp_raffle_tickets ADD COLUMN IF NOT EXISTS user_wallet TEXT;
ALTER TABLE public.lp_raffle_tickets ADD COLUMN IF NOT EXISTS tickets_bought INTEGER DEFAULT 1;
ALTER TABLE public.lp_raffle_tickets ADD COLUMN IF NOT EXISTS lp_spent INTEGER;
ALTER TABLE public.lp_raffle_tickets ADD COLUMN IF NOT EXISTS purchased_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.lp_raffle_tickets ADD COLUMN IF NOT EXISTS transaction_id TEXT;
ALTER TABLE public.lp_raffle_tickets ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

-- =====================================================
-- COMMENTS
-- =====================================================
COMMENT ON TABLE public.raffles IS 'LP-based raffle system - users spend LP for tickets, win G tokens';
COMMENT ON COLUMN public.raffles.lp_cost_per_ticket IS 'LP points required per ticket';
COMMENT ON COLUMN public.raffles.g_token_prize IS 'G token prize amount for winner';
COMMENT ON COLUMN public.raffles.max_tickets_per_user IS 'Maximum tickets one user can buy';
COMMENT ON COLUMN public.raffles.total_lp_spent IS 'Total LP spent by all participants';

COMMENT ON TABLE public.raffle_entries IS 'Aggregated ticket counts per user per raffle';
COMMENT ON TABLE public.raffle_winners IS 'Historical record of raffle winners';
COMMENT ON TABLE public.lp_raffle_tickets IS 'Individual LP ticket purchase transactions';
