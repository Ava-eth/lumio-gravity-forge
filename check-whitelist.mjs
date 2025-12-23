const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';
const contract = '0xe869068f5ebf5796a98a22007f1a0786e015734c';

// Some addresses from the cleanup list
const testAddresses = [
  '0x6bd68fd90e26e59298e21b6960041c3b86414d3a',
  '0x3360bf85b30deff1c0c12df2fdb82ea08ee22491',
  '0x75141680cff48030858b9c5edb98f138cb01f3fa'
];

async function check() {
  // Check total count
  const countResponse = await fetch(`${supabaseUrl}/rest/v1/contract_whitelist?contract_address=eq.${contract}&select=wallet_address`, {
    headers: { 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}`, 'Prefer': 'count=exact' }
  });
  console.log('Total count header:', countResponse.headers.get('content-range'));
  
  // Check specific addresses
  for (const addr of testAddresses) {
    const response = await fetch(`${supabaseUrl}/rest/v1/contract_whitelist?contract_address=eq.${contract}&wallet_address=eq.${addr}&select=*`, {
      headers: { 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` }
    });
    const data = await response.json();
    console.log(`${addr}: ${data.length > 0 ? 'FOUND' : 'NOT FOUND'}`);
  }
}

check().catch(console.error);
