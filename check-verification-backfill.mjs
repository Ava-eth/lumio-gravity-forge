import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://your-project.supabase.co';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || 'your-key';
const supabase = createClient(supabaseUrl, supabaseKey);

console.log('🔍 Checking verification requests that need backfill...\n');

// Find collections that are approved but not marked as verified
const { data: approvedButNotVerified, error } = await supabase
  .from('collection_verification_requests')
  .select('*')
  .eq('status', 'approved')
  .order('requested_at', { ascending: false });

if (error) {
  console.error('❌ Error:', error);
  process.exit(1);
}

console.log(`📊 Found ${approvedButNotVerified?.length || 0} collections with status='approved'\n`);

if (approvedButNotVerified && approvedButNotVerified.length > 0) {
  console.log('Collections that may need status update to "verified":\n');
  for (const req of approvedButNotVerified) {
    console.log(`📍 ${req.contract_address}`);
    console.log(`   Status: ${req.status}`);
    console.log(`   Reviewed at: ${req.reviewed_at || 'N/A'}`);
    console.log(`   Verified on-chain at: ${req.verified_on_chain_at || 'N/A'}`);
    console.log('');
  }
}

// Check for verified status
const { data: verifiedCollections } = await supabase
  .from('collection_verification_requests')
  .select('*')
  .eq('status', 'verified');

console.log(`✅ ${verifiedCollections?.length || 0} collections already have status='verified'\n`);
