import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODU4MDQyNSwiZXhwIjoyMDc0MTU2NDI1fQ.2s0kL49Zm0dvpDHyNJ8sY3E-PQN3uKVUdAV6BdcyP3E',
  {
    auth: { persistSession: false }
  }
);

async function applyMigration() {
  console.log('📝 Applying improved user stats cron migration...\n');
  
  const sql = readFileSync('supabase/migrations/20250102120000_improve_user_stats_cron.sql', 'utf8');
  
  const { data, error } = await supabase.rpc('exec_sql', { sql_query: sql });
  
  if (error) {
    console.error('❌ Error:', error);
    return;
  }
  
  console.log('✅ Migration applied successfully!');
  console.log('🔄 Cron job now runs every 30 minutes');
  console.log('📊 Processes 500 users per run (1000/hour)');
  console.log('⏱️  All 2k+ users will be refreshed every ~2 hours');
}

applyMigration().catch(console.error);
