import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://bnawrrhjqekagqcfasyu.supabase.co';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJuYXdycmhqcWVrYWdxY2Zhc3l1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzA1MzY2MDAsImV4cCI6MjA0NjExMjYwMH0.OE26OT2caN8rNz0pLAjZPPa_метаdataжщ8YQgHkkQ';

const supabase = createClient(supabaseUrl, supabaseKey);

console.log('🔍 Checking user_contracts table schema...\n');

// Get table schema
const { data: columns, error: schemaError } = await supabase
  .rpc('exec_sql', {
    query: `
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_name = 'user_contracts'
      ORDER BY ordinal_position;
    `
  })
  .single();

if (schemaError) {
  console.log('❌ Schema query failed, trying direct query...\n');
  
  // Try direct query instead
  const { data, error } = await supabase
    .from('user_contracts')
    .select('*')
    .limit(1);
  
  if (data && data.length > 0) {
    console.log('✅ user_contracts table columns:');
    console.log(Object.keys(data[0]));
    console.log('\nSample row:');
    console.log(data[0]);
  }
} else {
  console.log('✅ user_contracts schema:');
  console.log(columns);
}

// Check for is_verified column specifically
console.log('\n🔍 Checking for is_verified column...\n');

const { data: contracts, error: queryError } = await supabase
  .from('user_contracts')
  .select('id, contract_address, user_id, is_verified, is_public')
  .limit(5);

if (queryError) {
  console.error('❌ Error querying user_contracts:', queryError.message);
} else {
  console.log('✅ Sample user_contracts rows:');
  console.table(contracts);
  
  // Count by verification status
  const { data: stats, error: statsError } = await supabase
    .from('user_contracts')
    .select('is_verified', { count: 'exact' });
  
  if (!statsError && stats) {
    const verified = stats.filter(c => c.is_verified === true).length;
    const notVerified = stats.filter(c => c.is_verified === false || c.is_verified === null).length;
    
    console.log('\n📊 Verification Status:');
    console.log(`  Verified: ${verified}`);
    console.log(`  Not Verified: ${notVerified}`);
    console.log(`  Total: ${stats.length}`);
  }
}

// Check collection_verification_requests table
console.log('\n🔍 Checking collection_verification_requests table...\n');

const { data: requests, error: reqError } = await supabase
  .from('collection_verification_requests')
  .select('*')
  .limit(5);

if (reqError) {
  console.error('❌ Error querying collection_verification_requests:', reqError.message);
} else {
  console.log('✅ Sample collection_verification_requests rows:');
  console.table(requests);
  
  if (requests.length > 0) {
    console.log('\n📋 Available columns:');
    console.log(Object.keys(requests[0]));
  }
  
  // Count by status
  const { data: allRequests } = await supabase
    .from('collection_verification_requests')
    .select('status');
  
  if (allRequests) {
    const statusCounts = allRequests.reduce((acc, r) => {
      acc[r.status] = (acc[r.status] || 0) + 1;
      return acc;
    }, {});
    
    console.log('\n📊 Verification Request Status:');
    console.table(statusCounts);
  }
}
