import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

async function listNFTsWithSales() {
  const { data, error } = await supabase
    .from('activities')
    .select('collection_address, token_id, price, currency, created_at, nft_name')
    .eq('activity_type', 'sale')
    .not('collection_address', 'is', null)
    .not('token_id', 'is', null)
    .order('created_at', { ascending: false });
    
  if (error) {
    console.error('Error:', error);
    return;
  }
  
  // Get unique NFTs with their last sale
  const nftMap = new Map();
  data.forEach(sale => {
    const key = `${sale.collection_address.toLowerCase()}-${sale.token_id}`;
    if (!nftMap.has(key)) {
      nftMap.set(key, sale);
    }
  });
  
  console.log('NFTs with Last Sold Price Tag:\n');
  console.log('Token ID | Last Price | Name | Collection');
  console.log('---------|------------|------|------------');
  
  nftMap.forEach((sale, key) => {
    const name = sale.nft_name || 'Unknown';
    console.log(`#${String(sale.token_id).padEnd(6)} | ${String(sale.price).padEnd(10)} ${sale.currency} | ${name.slice(0,25).padEnd(25)} | ${sale.collection_address.slice(0,10)}...`);
  });
  
  console.log('\n---\nTest URLs (use with your site URL):');
  nftMap.forEach((sale) => {
    console.log(`/nft/${sale.collection_address}/${sale.token_id}`);
  });
  
  console.log('\nTotal unique NFTs with sales:', nftMap.size);
}

listNFTsWithSales();
