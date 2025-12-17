-- Re-enable cleanup-stale-listings cron job
-- Runs every 30 minutes to verify marketplace listings against blockchain

SELECT cron.schedule(
  'cleanup-stale-listings-every-30min',
  '*/30 * * * *',
  $$
  SELECT net.http_post(
    url:='https://qgpfqigfgnlexepgkncd.supabase.co/functions/v1/cleanup-stale-listings',
    headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzI2NTY3NzksImV4cCI6MjA0ODIzMjc3OX0.vJyFGV0FfW0E2eZ2kHHtXEEQ1Pjw-dCNUt0eX6SxDnE"}',
    body:='{}'
  )
  $$
);

-- Verify the schedule was created
SELECT jobname, schedule, active 
FROM cron.job 
WHERE jobname LIKE '%cleanup%';
