const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

console.log('🔍 Testing direct fetch without auth to see RLS impact...\n');

// Test with explicit headers
const response = await fetch(
  `${supabaseUrl}/rest/v1/collection_verification_requests?select=id,contract_name,status&limit=5`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

console.log('Response status:', response.status);
const data = await response.json();
console.log('Data:', data);

if (data.length === 0) {
  console.log('\n❌ No data returned - RLS is blocking reads');
  console.log('\nThe new SELECT policy requires auth.uid() but anon requests have no auth.uid()');
} else {
  console.log('\n✅ Data returned - RLS allows reads');
}
