const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

console.log('🔍 Checking current verification request statuses...\n');

const requestsResponse = await fetch(
  `${supabaseUrl}/rest/v1/collection_verification_requests?select=*&order=requested_at.desc&limit=10`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

const requests = await requestsResponse.json();

if (Array.isArray(requests)) {
  console.log('📋 Recent verification requests:\n');
  console.table(requests.map(r => ({
    name: r.contract_name || 'Unknown',
    address: r.contract_address.slice(0, 10) + '...',
    status: r.status,
    reviewed_at: r.reviewed_at ? new Date(r.reviewed_at).toLocaleString() : 'N/A',
    reviewed_by: r.reviewed_by_wallet ? r.reviewed_by_wallet.slice(0, 10) + '...' : 'N/A',
  })));
  
  // Count by status
  const statusCounts = requests.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    return acc;
  }, {});
  
  console.log('\n📊 Status distribution:');
  console.table(statusCounts);
} else {
  console.error('❌ Error:', requests);
}
