import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

const COLLECTION_ADDRESS = '0xe869068f5eBF5796A98A22007F1a0786e015734C'.toLowerCase();

async function checkAndFix() {
  // Check current record
  const { data: existing, error } = await supabase
    .from('user_contracts')
    .select('*')
    .eq('contract_address', COLLECTION_ADDRESS)
    .single();

  console.log('Current record:', existing);
  
  if (existing) {
    // Update to correct values
    const { data, error: updateError } = await supabase
      .from('user_contracts')
      .update({
        contract_name: 'Lumio OG Badge',
        contract_symbol: 'OG'
      })
      .eq('contract_address', COLLECTION_ADDRESS)
      .select()
      .single();
    
    if (updateError) {
      console.error('Update error:', updateError);
    } else {
      console.log('✅ Updated record:', data);
    }
  }
}

checkAndFix();
