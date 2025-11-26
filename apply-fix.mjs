const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

console.log('🔧 Applying SQL fix for get_external_collection_stats...\n');

const sql = `
DROP FUNCTION IF EXISTS get_external_collection_stats(TEXT);

CREATE OR REPLACE FUNCTION get_external_collection_stats(p_collection_address TEXT)
RETURNS TABLE (
  collection_address TEXT,
  total_listed BIGINT,
  floor_price DECIMAL(20, 8),
  total_volume DECIMAL(20, 8),
  avg_price DECIMAL(20, 8)
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p_collection_address AS collection_address,
    COUNT(*) FILTER (WHERE is_active = true) as total_listed,
    MIN(price) FILTER (WHERE is_active = true AND listing_type = 'fixed') as floor_price,
    SUM(price) FILTER (WHERE listing_status = 'sold') as total_volume,
    AVG(price) FILTER (WHERE is_active = true) as avg_price
  FROM external_marketplace_items
  WHERE external_marketplace_items.collection_address = p_collection_address;
END;
$$;
`;

// Try to execute via RPC (this won't work with anon key, but let's try query endpoint)
const response = await fetch(
  `${supabaseUrl}/rest/v1/rpc/exec`,
  {
    method: 'POST',
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: sql }),
  }
);

console.log('Response status:', response.status);
const result = await response.json();
console.log('Result:', result);

console.log('\n📝 SQL to run manually in Supabase SQL Editor:');
console.log(sql);
