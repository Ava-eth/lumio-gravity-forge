const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

console.log('🔍 Checking collection_verification_requests table schema...\n');

const requestsResponse = await fetch(
  `${supabaseUrl}/rest/v1/collection_verification_requests?limit=1&select=*`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

const requests = await requestsResponse.json();

if (Array.isArray(requests) && requests.length > 0) {
  console.log('✅ Table columns:');
  console.log(Object.keys(requests[0]));
  
  const hasVerifiedOnChainAt = Object.keys(requests[0]).includes('verified_on_chain_at');
  console.log('\n📋 Has verified_on_chain_at column?', hasVerifiedOnChainAt ? '✅ YES' : '❌ NO');
} else {
  console.log('❌ No data found');
}
