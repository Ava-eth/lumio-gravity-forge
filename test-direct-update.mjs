/**
 * Test direct database update to verify RLS is not blocking updates
 */
const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

const testRequestId = 'bd191a61-9a86-42af-b2bd-51f87ba61a88';

console.log('🔍 Step 1: Fetch current status...');

const fetchResponse = await fetch(
  `${supabaseUrl}/rest/v1/collection_verification_requests?id=eq.${testRequestId}&select=*`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

const beforeData = await fetchResponse.json();
console.log('📋 Current status:', beforeData[0]?.status);
console.log('📋 Full record:', JSON.stringify(beforeData[0], null, 2));

console.log('\n🔄 Step 2: Attempt to update status to "verified"...');

const updateResponse = await fetch(
  `${supabaseUrl}/rest/v1/collection_verification_requests?id=eq.${testRequestId}`,
  {
    method: 'PATCH',
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
      'Content-Type': 'application/json',
      'Prefer': 'return=representation',
    },
    body: JSON.stringify({
      status: 'verified',
      updated_at: new Date().toISOString(),
    }),
  }
);

const updateResult = await updateResponse.json();
console.log('📝 Update response status:', updateResponse.status);
console.log('📝 Update result:', JSON.stringify(updateResult, null, 2));

if (!updateResponse.ok) {
  console.error('❌ Update failed!');
  console.error('Response:', updateResult);
} else {
  console.log('✅ Update request successful');
}

console.log('\n🔍 Step 3: Verify the update...');

const verifyResponse = await fetch(
  `${supabaseUrl}/rest/v1/collection_verification_requests?id=eq.${testRequestId}&select=status,updated_at`,
  {
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
    }
  }
);

const afterData = await verifyResponse.json();
console.log('📋 Status after update:', afterData[0]?.status);

if (afterData[0]?.status === 'verified') {
  console.log('\n✅✅✅ SUCCESS! Database update works correctly!');
  console.log('The issue must be in the React code flow, not the database.');
} else {
  console.log('\n❌❌❌ FAILED! Database did not update.');
  console.log('This indicates an RLS policy or constraint issue.');
}
