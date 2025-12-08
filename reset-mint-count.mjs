import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://qgpfqigfgnlexepgkncd.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzI3OTM4MTYsImV4cCI6MjA0ODM2OTgxNn0.UnWn3lR6vy_0SqPMkm2diBaPhcCpORG7rLq7EhbqJYk";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const collectionAddress = '0x74316de712d9db0eb8c2f247ff7689154def6c7b';
const walletAddress = '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7';

async function resetMintCount() {
  console.log('Resetting mint count for testing...\n');
  console.log('Collection:', collectionAddress);
  console.log('Wallet:', walletAddress);
  
  // Delete the mint tracking record
  const { data, error } = await supabase
    .from('collection_wallet_mints')
    .delete()
    .eq('collection_address', collectionAddress.toLowerCase())
    .eq('wallet_address', walletAddress.toLowerCase())
    .select();
  
  if (error) {
    console.error('Error deleting record:', error);
  } else {
    console.log('\nDeleted records:', data?.length || 0);
  }
  
  // Verify it's gone
  const { data: check } = await supabase
    .from('collection_wallet_mints')
    .select('*')
    .eq('collection_address', collectionAddress.toLowerCase())
    .eq('wallet_address', walletAddress.toLowerCase());
  
  console.log('Remaining records:', check?.length || 0);
  console.log('\nYou can now test minting again!');
}

resetMintCount().catch(console.error);
