#!/usr/bin/env node
/**
 * Script to sync a Lumio Factory collection's NFT metadata to Supabase
 * Usage: node sync-collection-to-supabase.mjs <collectionAddress>
 * Example: node sync-collection-to-supabase.mjs 0x74316de712d9db0eb8c2f247ff7689154def6c7b
 */

import { createClient } from '@supabase/supabase-js';
import { createPublicClient, http } from 'viem';

const SUPABASE_URL = 'https://yiuzclzfbbzrqkytvkjh.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlpdXpjbHpmYmJ6cnFreXR2a2poIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzExMTIzMzcsImV4cCI6MjA0NjY4ODMzN30.CwLk7RZJGFvyWNDk1oJJhCdvhOBvhZiwgpb33K7DtP8';

const collectionAddress = process.argv[2];

if (!collectionAddress) {
  console.error('❌ Usage: node sync-collection-to-supabase.mjs <collectionAddress>');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const publicClient = createPublicClient({
  chain: {
    id: 1625,
    name: 'Gravity',
    nativeCurrency: { name: 'G', symbol: 'G', decimals: 18 },
    rpcUrls: {
      default: { http: ['https://rpc.gravity.xyz'] },
      public: { http: ['https://rpc.gravity.xyz'] },
    },
  },
  transport: http('https://rpc.gravity.xyz'),
});

const ERC721_ABI = [
  {
    inputs: [],
    name: 'name',
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'symbol',
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'totalSupply',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    name: 'tokenURI',
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    name: 'ownerOf',
    outputs: [{ name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
];

async function fetchMetadata(tokenURI) {
  try {
    // Convert IPFS URLs
    let httpUrl = tokenURI;
    if (tokenURI.startsWith('ipfs://')) {
      const hash = tokenURI.replace('ipfs://', '');
      httpUrl = `https://gateway.pinata.cloud/ipfs/${hash}`;
    }

    const response = await fetch(httpUrl);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.warn(`  ⚠️ Failed to fetch metadata: ${error.message}`);
    return null;
  }
}

async function syncCollection() {
  console.log(`\n🔍 Syncing collection: ${collectionAddress}\n`);

  try {
    // Get collection info
    const name = await publicClient.readContract({
      address: collectionAddress,
      abi: ERC721_ABI,
      functionName: 'name',
    });

    const symbol = await publicClient.readContract({
      address: collectionAddress,
      abi: ERC721_ABI,
      functionName: 'symbol',
    });

    const totalSupply = await publicClient.readContract({
      address: collectionAddress,
      abi: ERC721_ABI,
      functionName: 'totalSupply',
    });

    console.log(`📝 Collection: ${name} (${symbol})`);
    console.log(`📦 Total Supply: ${totalSupply}\n`);

    // Fetch and insert NFTs
    const nfts = [];
    const totalSupplyNum = Number(totalSupply);
    for (let tokenId = 0; tokenId < totalSupplyNum; tokenId++) {
      process.stdout.write(`\r🔄 Fetching NFT #${tokenId}/${totalSupplyNum - 1}...`);

      try {
        const [tokenURI, owner] = await Promise.all([
          publicClient.readContract({
            address: collectionAddress,
            abi: ERC721_ABI,
            functionName: 'tokenURI',
            args: [BigInt(tokenId)],
          }),
          publicClient.readContract({
            address: collectionAddress,
            abi: ERC721_ABI,
            functionName: 'ownerOf',
            args: [BigInt(tokenId)],
          }),
        ]);

        const metadata = await fetchMetadata(tokenURI);

        // Convert image URL if IPFS
        let imageUrl = metadata?.image || '';
        if (imageUrl.startsWith('ipfs://')) {
          const hash = imageUrl.replace('ipfs://', '');
          imageUrl = `https://gateway.pinata.cloud/ipfs/${hash}`;
        }

        nfts.push({
          collection_address: collectionAddress.toLowerCase(),
          token_id: tokenId,
          name: metadata?.name || `${name} #${tokenId}`,
          description: metadata?.description || '',
          image_url: imageUrl,
          owner_address: owner.toLowerCase(),
          attributes: metadata?.attributes || [],
          token_uri: tokenURI,
        });
      } catch (error) {
        console.log(`\n  ❌ Error fetching token #${tokenId}: ${error.message}`);
      }
    }

    console.log(`\n\n✅ Fetched ${nfts.length} NFTs from blockchain`);

    // Insert into Supabase in batches
    const BATCH_SIZE = 100;
    let inserted = 0;

    for (let i = 0; i < nfts.length; i += BATCH_SIZE) {
      const batch = nfts.slice(i, i + BATCH_SIZE);
      console.log(`\n📤 Inserting batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(nfts.length / BATCH_SIZE)} (${batch.length} NFTs)...`);
      
      // Log first item for debugging
      if (i === 0) {
        console.log('Sample NFT data:', JSON.stringify(batch[0], null, 2));
      }

      const { data, error } = await supabase
        .from('nft_metadata')
        .upsert(batch, {
          onConflict: 'collection_address,token_id',
        });

      if (error) {
        console.error(`  ❌ Error inserting batch:`, error);
      } else {
        inserted += batch.length;
        console.log(`  ✅ Inserted ${batch.length} NFTs (Total: ${inserted}/${nfts.length})`);
      }
    }

    console.log(`\n\n🎉 Sync complete! ${inserted}/${nfts.length} NFTs added to Supabase`);
    console.log(`\n📊 Collection ${collectionAddress} is now ready to display on the marketplace!\n`);
  } catch (error) {
    console.error(`\n❌ Fatal error: ${error.message}`);
    process.exit(1);
  }
}

syncCollection();
