import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

console.log('Checking nft_metadata table for collection 0x74316de712d9db0eb8c2f247ff7689154def6c7b\n');

// Try exact match
console.log('1. Exact match (lowercase):');
const { data: d1, error: e1, count: c1 } = await supabase
  .from('nft_metadata')
  .select('*', { count: 'exact' })
  .eq('collection_address', '0x74316de712d9db0eb8c2f247ff7689154def6c7b')
  .limit(3);
console.log('Error:', e1);
console.log('Count:', c1);
console.log('Data:', JSON.stringify(d1, null, 2));

// Try case-insensitive match
console.log('\n2. Case-insensitive match (ilike):');
const { data: d2, error: e2, count: c2 } = await supabase
  .from('nft_metadata')
  .select('*', { count: 'exact' })
  .ilike('collection_address', '0x74316de712d9db0eb8c2f247ff7689154def6c7b')
  .limit(3);
console.log('Error:', e2);
console.log('Count:', c2);
console.log('Data:', JSON.stringify(d2, null, 2));

// Check total rows
console.log('\n3. Total rows in nft_metadata:');
const { count: total } = await supabase
  .from('nft_metadata')
  .select('*', { count: 'exact', head: true });
console.log('Total rows:', total);

// Get sample of any data
console.log('\n4. Sample rows (first 5):');
const { data: sample } = await supabase
  .from('nft_metadata')
  .select('collection_address, token_id, name')
  .limit(5);
console.log('Sample:', JSON.stringify(sample, null, 2));
