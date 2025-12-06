/**
 * Test if the status constraint allows 'verified'
 */
const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

// First check if there are any verified records (proves constraint allows it)
console.log('🔍 Checking for existing verified records...');

const verifiedResponse = await fetch(
  `${supabaseUrl}/rest/v1/collection_verification_requests?status=eq.verified&select=id,contract_name,status`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

const verifiedData = await verifiedResponse.json();
console.log('📋 Verified records:', verifiedData);

if (verifiedData.length > 0) {
  console.log('✅ Constraint allows "verified" status (found existing records)');
} else {
  console.log('⚠️ No verified records found - constraint may or may not allow it');
}

// Check all records
console.log('\n🔍 Getting all records to understand distribution...');

const allResponse = await fetch(
  `${supabaseUrl}/rest/v1/collection_verification_requests?select=id,contract_name,status&order=requested_at.desc`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

const allData = await allResponse.json();
console.log('\n📊 Status distribution:');
const counts = allData.reduce((acc, r) => {
  acc[r.status] = (acc[r.status] || 0) + 1;
  return acc;
}, {});
console.table(counts);

console.log('\n📋 All records:');
console.table(allData.map(r => ({ name: r.contract_name?.slice(0, 30), status: r.status })));
