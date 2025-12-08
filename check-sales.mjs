const { createClient } = await import('@supabase/supabase-js').then(m => m.createClient ? m : m.default);

const supabase = createClient(
  'https://qgpfqigfgnlexepgkncd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E'
);

async function check() {
  // Get all unique collection addresses from sale activities
  const { data, error } = await supabase
    .from('activities')
    .select('collection_address, data_source')
    .eq('activity_type', 'sale')
    .not('collection_address', 'is', null);
    
  if (error) {
    console.error('Error:', error);
    return;
  }
  
  // Group by collection address
  const collections = new Map();
  data.forEach(item => {
    const addr = item.collection_address ? item.collection_address.toLowerCase() : null;
    if (addr) {
      if (!collections.has(addr)) {
        collections.set(addr, { count: 0, dataSources: new Set() });
      }
      collections.get(addr).count++;
      collections.get(addr).dataSources.add(item.data_source || 'unknown');
    }
  });
  
  console.log('Collections with sale activities:');
  collections.forEach((info, addr) => {
    const sources = Array.from(info.dataSources).join(', ');
    console.log('  ' + addr.slice(0,10) + '... - ' + info.count + ' sales (sources: ' + sources + ')');
  });
  
  console.log('\nTotal collections with sales:', collections.size);
}
check();
