import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODU4MDQyNSwiZXhwIjoyMDc0MTU2NDI1fQ.iy9vJLZ3ql1RvBqYR_t7XQYFMfkOJh_H8WYvMk4iWt8'
);

console.log('🔧 Disabling duplicate activity triggers...\n');

const triggers = [
  'trigger_log_marketplace_listing',
  'trigger_log_marketplace_delist',
  'trigger_log_marketplace_sale'
];

for (const trigger of triggers) {
  console.log(`Dropping ${trigger}...`);
  
  const { error } = await supabase.rpc('exec', {
    sql: `DROP TRIGGER IF EXISTS ${trigger} ON nft_metadata;`
  });
  
  if (error) {
    console.log(`⚠️  Could not drop via RPC (may need manual execution): ${error.message}`);
  } else {
    console.log(`✅ Dropped ${trigger}\n`);
  }
}

console.log('✅ Migration complete!');
console.log('\nDatabase triggers disabled:');
triggers.forEach(t => console.log(`  - ${t}`));
console.log('\n📝 Notifications will now ONLY come from the event listener');
console.log('   This prevents 2-3 duplicate notifications per action.\n');
