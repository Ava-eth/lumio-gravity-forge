-- Migration: Schedule marketplace event indexing and cleanup cron jobs
-- Date: 2024-12-12
-- Purpose: Set up scheduled runs for index-marketplace-events and cleanup-stale-listings
-- NOTE: API keys are read from Supabase Vault or configured via Dashboard. 
--       Placeholder shown below - replace with actual key when applying.

-- Enable required extensions
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- ========================================
-- Schedule index-marketplace-events every 5 minutes
-- This catches blockchain events (listings, sales, delistings) from all 3 marketplaces
-- ========================================
select cron.schedule(
  'index-marketplace-events',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://qgpfqigfgnlexepgkncd.supabase.co/functions/v1/index-marketplace-events',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer <SUPABASE_ANON_KEY>'
    ),
    body := '{}'::jsonb
  );
  $$
);

-- ========================================
-- Schedule cleanup-stale-listings every 30 minutes
-- This verifies all "active" listings against blockchain state as a safety net
-- ========================================
select cron.schedule(
  'cleanup-stale-listings',
  '*/30 * * * *',
  $$
  select net.http_post(
    url := 'https://qgpfqigfgnlexepgkncd.supabase.co/functions/v1/cleanup-stale-listings',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer <SUPABASE_ANON_KEY>'
    ),
    body := '{}'::jsonb
  );
  $$
);

-- ========================================
-- Useful management queries (run manually as needed)
-- ========================================

-- View all scheduled jobs:
-- select * from cron.job;

-- View job run history:
-- select * from cron.job_run_details order by start_time desc limit 20;

-- Unschedule a job:
-- select cron.unschedule('index-marketplace-events');
-- select cron.unschedule('cleanup-stale-listings');

-- Run a job immediately (for testing):
-- select cron.schedule('run-indexer-now', 'now', $$ select net.http_post(...) $$);
