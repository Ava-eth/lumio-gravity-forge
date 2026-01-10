-- Migration: Drop legacy nfts table
-- Date: 2026-01-10
-- Purpose: Remove deprecated 'nfts' table that is no longer used
-- 
-- BACKGROUND:
-- The 'nfts' table was created in Sept 2025 with a UUID-based schema (owner_id, creator_id)
-- It has been fully replaced by 'nft_metadata' table (Oct 2025) which uses wallet addresses directly
-- 
-- VERIFICATION BEFORE RUNNING:
-- 1. Confirm nfts table is empty: SELECT COUNT(*) FROM nfts;
-- 2. Confirm no code references: grep -r "from.*nfts" src/ supabase/functions/
-- 3. Backup if needed: pg_dump -t nfts > nfts_backup.sql
--
-- AFFECTED:
-- - Drops 'nfts' table and all associated RLS policies

-- ========================================
-- Step 1: Drop RLS policies on nfts table (IF EXISTS handles missing policies)
-- ========================================
DROP POLICY IF EXISTS "NFTs are viewable by everyone" ON public.nfts;
DROP POLICY IF EXISTS "Users can create NFTs" ON public.nfts;
DROP POLICY IF EXISTS "Users can update their own NFTs" ON public.nfts;

-- ========================================
-- Step 2: Drop the nfts table
-- ========================================
DROP TABLE IF EXISTS public.nfts CASCADE;

-- ========================================
-- Log completion
-- ========================================
DO $$
BEGIN
  RAISE NOTICE 'Successfully dropped legacy table: nfts';
END $$;
