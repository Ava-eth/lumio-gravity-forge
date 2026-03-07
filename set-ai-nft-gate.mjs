import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';

const envContent = readFileSync('.env', 'utf8');
const envVars = Object.fromEntries(
  envContent.split('\n')
    .filter(line => line && !line.startsWith('#') && line.includes('='))
    .map(line => {
      const [key, ...valueParts] = line.split('=');
      return [key.trim(), valueParts.join('=').replace(/^"|"$/g, '').trim()];
    })
);

const supabase = createClient(
  envVars.VITE_SUPABASE_URL,
  envVars.SUPABASE_SERVICE_ROLE_KEY || envVars.VITE_SUPABASE_PUBLISHABLE_KEY
);

const gateConfig = {
  collection_address: '0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de',
  collection_name: 'Lumio Genesis',
  gate_enabled: true,
  gate_chat: true,
  gate_api: true,
};

console.log('Setting AI NFT gate config:', gateConfig);

const { data, error } = await supabase
  .from('app_settings')
  .upsert(
    { key: 'ai_gate_collection', value: JSON.stringify(gateConfig) },
    { onConflict: 'key' }
  )
  .select();

if (error) {
  console.error('Error:', error.message);
  console.log('\nNote: If RLS is blocking this, go to the admin panel → AI Users → Gate Config,');
  console.log('then set the collection address to:', gateConfig.collection_address);
} else {
  console.log('✓ Gate config saved to Supabase successfully');
  console.log('Result:', data);
}
