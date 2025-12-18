/**
 * Apply section-specific priority columns migration
 * Run: node apply-section-priorities.mjs
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseServiceKey) {
  console.error('❌ SUPABASE_SERVICE_KEY environment variable is required');
  console.log('Usage: SUPABASE_SERVICE_KEY=your_service_key node apply-section-priorities.mjs');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

const sql = `
-- Add section-specific priority columns to external_collection_settings
ALTER TABLE external_collection_settings
ADD COLUMN IF NOT EXISTS new_priority INTEGER DEFAULT NULL,
ADD COLUMN IF NOT EXISTS hot_priority INTEGER DEFAULT NULL,
ADD COLUMN IF NOT EXISTS stats_priority INTEGER DEFAULT NULL;

-- Add section-specific priority columns to user_contracts (for Lumio Factory collections)
ALTER TABLE user_contracts
ADD COLUMN IF NOT EXISTS new_priority INTEGER DEFAULT NULL,
ADD COLUMN IF NOT EXISTS hot_priority INTEGER DEFAULT NULL,
ADD COLUMN IF NOT EXISTS stats_priority INTEGER DEFAULT NULL;
`;

async function applyMigration() {
  console.log('🔄 Applying section-specific priority columns migration...');
  
  // We need to run raw SQL - use the REST API
  const { data, error } = await supabase.rpc('exec_sql', { sql_query: sql }).single();
  
  if (error) {
    // If exec_sql doesn't exist, we'll need to apply manually
    console.log('⚠️ Could not apply via RPC. Please run the following SQL in the Supabase Dashboard SQL Editor:');
    console.log('\n' + '='.repeat(80));
    console.log(sql);
    console.log('='.repeat(80) + '\n');
    console.log('After applying, run: npx supabase gen types typescript --project-id qgpfqigfgnlexepgkncd > src/integrations/supabase/types.ts');
    return;
  }
  
  console.log('✅ Migration applied successfully!');
  console.log('📋 Now regenerate types: npx supabase gen types typescript --project-id qgpfqigfgnlexepgkncd > src/integrations/supabase/types.ts');
}

applyMigration().catch(console.error);
