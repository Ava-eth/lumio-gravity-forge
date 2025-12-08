import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

const TESR = '0x74316de712d9db0eb8c2f247ff7689154def6c7b';

const { data, error } = await supabase
  .from('activities')
  .select('*')
  .eq('activity_type', 'sale')
  .ilike('collection_address', TESR)
  .eq('token_id', 7);

if (error) {
  console.error('Error:', error);
} else {
  console.log('Sales for TESR Token #7:', data.length, 'records');
  if (data.length > 0) {
    data.forEach(sale => {
      console.log('  Price:', sale.price, sale.currency);
      console.log('  Date:', sale.created_at);
      console.log('  NFT Name:', sale.nft_name);
    });
  }
}
