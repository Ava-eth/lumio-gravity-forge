import { createPublicClient, http, parseAbiItem } from 'viem';
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const client = createPublicClient({
  transport: http('https://rpc.gravity.xyz')
});

const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';
const supabase = createClient(supabaseUrl, supabaseKey);

const collection = '0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de';

// Get all mint events
const logs = await client.getLogs({
  address: collection,
  event: parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)'),
  fromBlock: 0n,
  toBlock: 'latest',
  args: { from: '0x0000000000000000000000000000000000000000' }
});

console.log('Found', logs.length, 'mint events');

// Get NFT metadata for names/images
const { data: nftMetadata } = await supabase
  .from('nft_metadata')
  .select('token_id, name, image_url')
  .eq('collection_address', collection.toLowerCase());

const metadataMap = {};
nftMetadata?.forEach(n => { metadataMap[n.token_id] = n; });

// Build SQL VALUES
let sql = `-- Correct mint activities with actual minters from blockchain Transfer events
-- Collection: ${collection}
-- Generated: ${new Date().toISOString()}

INSERT INTO activities (
  activity_type,
  from_address,
  collection_address,
  token_id,
  nft_name,
  nft_image_url,
  created_at
)
VALUES
`;

const values = [];
for (const log of logs) {
  const tokenId = Number(log.args.tokenId);
  const minter = log.args.to.toLowerCase();
  const meta = metadataMap[tokenId] || {};
  const name = (meta.name || `Lumio Welcome Pass #${tokenId}`).replace(/'/g, "''");
  const image = meta.image_url || `https://pub-7d8f128a78dd4918a6034b2bcfb8b5bd.r2.dev/${tokenId}.png`;
  
  values.push(`  ('mint', '${minter}', '${collection}', ${tokenId}, '${name}', '${image}', NOW())`);
}

sql += values.join(',\n') + ';';

fs.writeFileSync('supabase/migrations/20251227_correct_mint_activities.sql', sql);
console.log('Generated migration with', values.length, 'mint activities');
