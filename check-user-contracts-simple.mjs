const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

console.log('🔍 Checking user_contracts table...\n');

// Get user_contracts data
const contractsResponse = await fetch(
  `${supabaseUrl}/rest/v1/user_contracts?limit=5&select=*`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

const contracts = await contractsResponse.json();

if (Array.isArray(contracts) && contracts.length > 0) {
  console.log('✅ user_contracts columns:');
  console.log(Object.keys(contracts[0]));
  console.log('\n📋 Sample rows:');
  console.table(contracts);
} else {
  console.log('❌ No data or error:', contracts);
}

// Check collection_verification_requests
console.log('\n🔍 Checking collection_verification_requests table...\n');

const requestsResponse = await fetch(
  `${supabaseUrl}/rest/v1/collection_verification_requests?limit=10&select=*&order=requested_at.desc`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

const requests = await requestsResponse.json();

if (Array.isArray(requests) && requests.length > 0) {
  console.log('✅ collection_verification_requests columns:');
  console.log(Object.keys(requests[0]));
  console.log('\n📋 Sample rows:');
  console.table(requests);
  
  // Count by status
  const statusCounts = requests.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    return acc;
  }, {});
  
  console.log('\n📊 Status counts in sample:');
  console.table(statusCounts);
} else {
  console.log('❌ No data or error:', requests);
}
