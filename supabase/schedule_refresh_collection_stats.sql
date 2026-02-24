-- Schedule refresh-collection-stats to run every 30 minutes
SELECT cron.schedule(
  'refresh-collection-stats-every-30min',
  '*/30 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://qgpfqigfgnlexepgkncd.supabase.co/functions/v1/refresh-collection-stats',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
    ),
    body := '{}'::jsonb
  );
  $$
);
