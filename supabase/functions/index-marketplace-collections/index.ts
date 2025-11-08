import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';
import { ethers } from 'https://esm.sh/ethers@6.15.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const MARKETPLACE_ADDRESS = '0xAa5528414ce0088f401B8E6553f94c64D36522a9';
const RPC_URL = 'https://rpc.ankr.com/gravity';

const MARKETPLACE_ABI = [
  'event Listed(address indexed seller, address indexed collection, uint256 indexed tokenId, uint256 price, bool isPrivate, address allowedBuyer)',
  'event NFTSold(address indexed buyer, address indexed seller, address indexed collection, uint256 tokenId, uint256 price)',
];

const ERC721_ABI = [
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function totalSupply() view returns (uint256)',
  'function supportsInterface(bytes4) view returns (bool)',
];

const ERC165_INTERFACE_ID = '0x01ffc9a7';
const ERC721_INTERFACE_ID = '0x80ac58cd';
const ERC1155_INTERFACE_ID = '0xd9b67a26';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('🔍 Starting marketplace collection indexer...');

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const provider = new ethers.JsonRpcProvider(RPC_URL);
    const marketplaceContract = new ethers.Contract(MARKETPLACE_ADDRESS, MARKETPLACE_ABI, provider);

    const latestBlock = await provider.getBlockNumber();
    const fromBlock = latestBlock - 50000; // Scan last ~50k blocks

    console.log(`📊 Scanning blocks ${fromBlock} to ${latestBlock}`);

    // Fetch Listed events
    const listedEvents = await marketplaceContract.queryFilter(
      marketplaceContract.filters.Listed(),
      fromBlock,
      latestBlock
    );

    // Fetch NFTSold events
    const soldEvents = await marketplaceContract.queryFilter(
      marketplaceContract.filters.NFTSold(),
      fromBlock,
      latestBlock
    );

    console.log(`📋 Found ${listedEvents.length} Listed events and ${soldEvents.length} Sold events`);

    // Extract unique collection addresses
    const collectionAddresses = new Set<string>();
    
    listedEvents.forEach((event: any) => {
      if (event.args?.collection) {
        collectionAddresses.add(event.args.collection.toLowerCase());
      }
    });

    soldEvents.forEach((event: any) => {
      if (event.args?.collection) {
        collectionAddresses.add(event.args.collection.toLowerCase());
      }
    });

    console.log(`🎨 Found ${collectionAddresses.size} unique collections`);

    // Fetch existing contracts from DB
    const { data: existingContracts } = await supabase
      .from('public_contracts')
      .select('contract_address')
      .in('contract_address', Array.from(collectionAddresses));

    const existingAddresses = new Set(
      existingContracts?.map(c => c.contract_address.toLowerCase()) || []
    );

    let indexed = 0;
    let failed = 0;

    // Process each new collection
    for (const address of collectionAddresses) {
      if (existingAddresses.has(address)) {
        console.log(`⏭️ Skipping existing contract: ${address}`);
        continue;
      }

      try {
        console.log(`🔎 Analyzing contract: ${address}`);

        const contract = new ethers.Contract(address, ERC721_ABI, provider);

        // Check if it supports ERC165
        let supportsERC165 = false;
        try {
          supportsERC165 = await contract.supportsInterface(ERC165_INTERFACE_ID);
        } catch {
          console.log(`⚠️ ${address} does not support ERC165`);
        }

        // Determine contract type
        let contractType = 'ERC721'; // Default
        if (supportsERC165) {
          try {
            const isERC721 = await contract.supportsInterface(ERC721_INTERFACE_ID);
            const isERC1155 = await contract.supportsInterface(ERC1155_INTERFACE_ID);

            if (isERC1155) {
              contractType = 'ERC1155';
            } else if (isERC721) {
              contractType = 'ERC721';
            }
          } catch (error) {
            console.log(`⚠️ Error checking interface for ${address}:`, error.message);
          }
        }

        // Fetch metadata
        let name = '';
        let symbol = '';
        let totalSupply = 0;

        try {
          name = await contract.name();
        } catch {
          name = `Unknown Collection`;
        }

        try {
          symbol = await contract.symbol();
        } catch {
          symbol = '';
        }

        try {
          const supply = await contract.totalSupply();
          totalSupply = Number(supply);
        } catch {
          // totalSupply optional
        }

        // Insert into database
        const { error: insertError } = await supabase
          .from('public_contracts')
          .insert({
            contract_address: address,
            contract_name: name,
            contract_symbol: symbol,
            contract_type: contractType,
            total_supply: totalSupply,
            first_seen_block: fromBlock,
            last_synced_at: new Date().toISOString(),
            is_verified: false,
            owner_count: 0,
            metadata: {},
          });

        if (insertError) {
          console.error(`❌ Error inserting ${address}:`, insertError);
          failed++;
        } else {
          console.log(`✅ Indexed ${name} (${symbol}) - ${contractType}`);
          indexed++;
        }
      } catch (error) {
        console.error(`❌ Error processing ${address}:`, error.message);
        failed++;
      }
    }

    console.log(`✨ Indexing complete: ${indexed} new collections, ${failed} failed`);

    return new Response(
      JSON.stringify({
        success: true,
        indexed,
        failed,
        total_found: collectionAddresses.size,
        scanned_blocks: latestBlock - fromBlock,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('❌ Indexer error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
