-- =====================================================
-- FIX RAFFLE & MYSTERY BOX ADMIN RLS
-- Allow admin operations via permissive policies
-- =====================================================

-- Drop ALL existing policies on raffles
DROP POLICY IF EXISTS "Anyone can read raffles" ON public.raffles;
DROP POLICY IF EXISTS "Admin can insert raffles" ON public.raffles;
DROP POLICY IF EXISTS "Admin can update raffles" ON public.raffles;
DROP POLICY IF EXISTS "Admin can delete raffles" ON public.raffles;
DROP POLICY IF EXISTS "Anyone can insert raffles" ON public.raffles;
DROP POLICY IF EXISTS "Anyone can update raffles" ON public.raffles;
DROP POLICY IF EXISTS "Anyone can delete raffles" ON public.raffles;
DROP POLICY IF EXISTS "Raffles are viewable by everyone" ON public.raffles;
DROP POLICY IF EXISTS "Raffles can be created" ON public.raffles;
DROP POLICY IF EXISTS "Raffles can be updated" ON public.raffles;
DROP POLICY IF EXISTS "Raffles can be deleted" ON public.raffles;
DROP POLICY IF EXISTS "Anyone can view raffles" ON public.raffles;
DROP POLICY IF EXISTS "Allow raffle creation" ON public.raffles;
DROP POLICY IF EXISTS "Allow raffle updates" ON public.raffles;
DROP POLICY IF EXISTS "Allow raffle deletion" ON public.raffles;
DROP POLICY IF EXISTS "Anyone can view active raffles" ON public.raffles;
DROP POLICY IF EXISTS "Admin can manage raffles" ON public.raffles;

-- Recreate with permissive policies (admin check done in app layer)
CREATE POLICY "Raffles are viewable by everyone" ON public.raffles
  FOR SELECT USING (true);

CREATE POLICY "Raffles can be created" ON public.raffles
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Raffles can be updated" ON public.raffles
  FOR UPDATE USING (true) WITH CHECK (true);

CREATE POLICY "Raffles can be deleted" ON public.raffles
  FOR DELETE USING (true);

-- Grants for raffles
GRANT SELECT, INSERT, UPDATE, DELETE ON public.raffles TO authenticated, anon;

-- =====================================================
-- Fix reward_pool RLS
-- =====================================================
ALTER TABLE IF EXISTS public.reward_pool ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read reward_pool" ON public.reward_pool;
DROP POLICY IF EXISTS "Anyone can manage reward_pool" ON public.reward_pool;
DROP POLICY IF EXISTS "Reward pool viewable" ON public.reward_pool;
DROP POLICY IF EXISTS "Reward pool insertable" ON public.reward_pool;
DROP POLICY IF EXISTS "Reward pool updatable" ON public.reward_pool;
DROP POLICY IF EXISTS "Reward pool deletable" ON public.reward_pool;

CREATE POLICY "Reward pool viewable" ON public.reward_pool
  FOR SELECT USING (true);

CREATE POLICY "Reward pool insertable" ON public.reward_pool
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Reward pool updatable" ON public.reward_pool
  FOR UPDATE USING (true) WITH CHECK (true);

CREATE POLICY "Reward pool deletable" ON public.reward_pool
  FOR DELETE USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.reward_pool TO authenticated, anon;

-- =====================================================
-- Fix box_reward_weights RLS
-- =====================================================
ALTER TABLE IF EXISTS public.box_reward_weights ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read box_reward_weights" ON public.box_reward_weights;
DROP POLICY IF EXISTS "Box weights viewable" ON public.box_reward_weights;
DROP POLICY IF EXISTS "Box weights insertable" ON public.box_reward_weights;
DROP POLICY IF EXISTS "Box weights updatable" ON public.box_reward_weights;
DROP POLICY IF EXISTS "Box weights deletable" ON public.box_reward_weights;

CREATE POLICY "Box weights viewable" ON public.box_reward_weights
  FOR SELECT USING (true);

CREATE POLICY "Box weights insertable" ON public.box_reward_weights
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Box weights updatable" ON public.box_reward_weights
  FOR UPDATE USING (true) WITH CHECK (true);

CREATE POLICY "Box weights deletable" ON public.box_reward_weights
  FOR DELETE USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.box_reward_weights TO authenticated, anon;

-- =====================================================
-- Fix mystery_boxes RLS
-- =====================================================
DROP POLICY IF EXISTS "Mystery boxes viewable" ON public.mystery_boxes;
DROP POLICY IF EXISTS "Mystery boxes insertable" ON public.mystery_boxes;
DROP POLICY IF EXISTS "Mystery boxes updatable" ON public.mystery_boxes;
DROP POLICY IF EXISTS "Mystery boxes deletable" ON public.mystery_boxes;

CREATE POLICY "Mystery boxes viewable" ON public.mystery_boxes
  FOR SELECT USING (true);

CREATE POLICY "Mystery boxes insertable" ON public.mystery_boxes
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Mystery boxes updatable" ON public.mystery_boxes
  FOR UPDATE USING (true) WITH CHECK (true);

CREATE POLICY "Mystery boxes deletable" ON public.mystery_boxes
  FOR DELETE USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mystery_boxes TO authenticated, anon;
