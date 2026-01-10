import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';

// Load environment variables from .env file
const envContent = readFileSync('.env', 'utf8');
const envVars = Object.fromEntries(
  envContent.split('\n')
    .filter(line => line && !line.startsWith('#'))
    .map(line => {
      const [key, ...valueParts] = line.split('=');
      return [key, valueParts.join('=').replace(/^"|"$/g, '')];
    })
);

const supabase = createClient(
  envVars.VITE_SUPABASE_URL,
  envVars.SUPABASE_SERVICE_ROLE_KEY,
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
