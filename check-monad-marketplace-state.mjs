#!/usr/bin/env node
/**
 * Check Monad Marketplace On-Chain State
 * Verify why delist is failing on Monad but working on Gravity
 */

import { createPublicClient, http, parseAbi } from 'viem';
import { createClient } from '@supabase/supabase-js';

// Monad Chain Config
const monadChain = {
  id: 143,
  name: 'Monad',
  rpcUrls: {
    default: { http: ['https://testnet.monad.xyz'] }
  }
};

const MONAD_MARKETPLACE = '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc';

const client = createPublicClient({
  chain: monadChain,
  transport: http(monadChain.rpcUrls.default.http[0])
});

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_ANON_KEY
);

const MARKETPLACE_ABI = parseAbi([
  'function listings(address collection, uint256 tokenId) view returns (address collection, uint256 tokenId, address seller, uint256 price, bool active, bool isPrivate, address allowedBuyer)',
  'function originalOwners(address collection, uint256 tokenId) view returns (address)',
]);

const NFT_ABI = parseAbi([
  'function ownerOf(uint256 tokenId) view returns (address)',
  'function getApproved(uint256 tokenId) view returns (address)',
  'function isApprovedForAll(address owner, address operator) view returns (bool)',
]);

async function checkMonadMarketplace() {
  console.log('🔍 Checking Monad Marketplace State...\n');
  
  // Get Monad NFTs marked as listed in database
  const { data: listedNFTs, error } = await supabase
    .from('nft_metadata')
    .select('collection_address, token_id, name, seller_address, owner_address, is_listed, price')
    .eq('chain_id', 143)
    .eq('is_listed', true)
    .limit(10);
  
  if (error) {
    console.error('❌ Database error:', error);
    return;
  }
  
  if (!listedNFTs || listedNFTs.length === 0) {
    console.log('✅ No Monad NFTs marked as listed in database');
    return;
  }
  
  console.log(`Found ${listedNFTs.length} Monad NFTs marked as listed in database\n`);
  
  for (const nft of listedNFTs) {
    console.log(`\n${'='.repeat(80)}`);
    console.log(`NFT: ${nft.name || 'Unnamed'}`);
    console.log(`Collection: ${nft.collection_address}`);
    console.log(`Token ID: ${nft.token_id}`);
    console.log(`Database Seller: ${nft.seller_address}`);
    console.log(`Database Owner: ${nft.owner_address}`);
    console.log(`Database Price: ${nft.price}`);
    
    try {
      // 1. Check on-chain NFT owner
      const actualOwner = await client.readContract({
        address: nft.collection_address,
        abi: NFT_ABI,
        functionName: 'ownerOf',
        args: [BigInt(nft.token_id)]
      });
      
      console.log(`\n📍 On-Chain NFT Owner: ${actualOwner}`);
      console.log(`   Is in marketplace? ${actualOwner.toLowerCase() === MONAD_MARKETPLACE.toLowerCase() ? '✅ YES' : '❌ NO'}`);
      
      // 2. Check marketplace listing state
      const listing = await client.readContract({
        address: MONAD_MARKETPLACE,
        abi: MARKETPLACE_ABI,
        functionName: 'listings',
        args: [nft.collection_address, BigInt(nft.token_id)]
      });
      
      console.log(`\n📋 Marketplace Listing State:`);
      console.log(`   Collection: ${listing[0]}`);
      console.log(`   Token ID: ${listing[1]}`);
      console.log(`   Seller: ${listing[2]}`);
      console.log(`   Price: ${listing[3]}`);
      console.log(`   Active: ${listing[4] ? '✅ YES' : '❌ NO'}`);
      console.log(`   Is Private: ${listing[5]}`);
      console.log(`   Allowed Buyer: ${listing[6]}`);
      
      // 3. Check originalOwners mapping
      const originalOwner = await client.readContract({
        address: MONAD_MARKETPLACE,
        abi: MARKETPLACE_ABI,
        functionName: 'originalOwners',
        args: [nft.collection_address, BigInt(nft.token_id)]
      });
      
      console.log(`\n👤 Original Owner (from contract): ${originalOwner}`);
      
      // 4. Check approvals
      const approved = await client.readContract({
        address: nft.collection_address,
        abi: NFT_ABI,
        functionName: 'getApproved',
        args: [BigInt(nft.token_id)]
      });
      
      console.log(`\n🔐 Approvals:`);
      console.log(`   Approved address: ${approved}`);
      
      if (actualOwner.toLowerCase() !== '0x0000000000000000000000000000000000000000') {
        const isApprovedForAll = await client.readContract({
          address: nft.collection_address,
          abi: NFT_ABI,
          functionName: 'isApprovedForAll',
          args: [actualOwner, MONAD_MARKETPLACE]
        });
        console.log(`   Is marketplace approved for all: ${isApprovedForAll ? '✅ YES' : '❌ NO'}`);
      }
      
      // 5. Analysis
      console.log(`\n🔍 ANALYSIS:`);
      
      const issues = [];
      
      if (actualOwner.toLowerCase() !== MONAD_MARKETPLACE.toLowerCase()) {
        issues.push(`❌ NFT is NOT in marketplace contract (owner: ${actualOwner})`);
      }
      
      if (!listing[4]) {
        issues.push(`❌ Listing is NOT active in contract`);
      }
      
      if (listing[2] === '0x0000000000000000000000000000000000000000') {
        issues.push(`❌ No seller set in contract listing`);
      }
      
      if (nft.seller_address && listing[2] !== '0x0000000000000000000000000000000000000000' &&
          nft.seller_address.toLowerCase() !== listing[2].toLowerCase()) {
        issues.push(`⚠️ Database seller (${nft.seller_address}) != Contract seller (${listing[2]})`);
      }
      
      if (issues.length === 0) {
        console.log(`   ✅ Everything looks correct!`);
      } else {
        issues.forEach(issue => console.log(`   ${issue}`));
      }
      
      // 6. Can this NFT be delisted?
      console.log(`\n🎯 CAN DELIST?`);
      if (actualOwner.toLowerCase() === MONAD_MARKETPLACE.toLowerCase() && listing[4]) {
        console.log(`   ✅ YES - NFT is in marketplace and listing is active`);
        console.log(`   👤 Must be called by: ${listing[2]}`);
      } else {
        console.log(`   ❌ NO - Would fail with:`);
        if (!listing[4]) {
          console.log(`      - "NotListed" error (listing.active = false)`);
        }
        if (actualOwner.toLowerCase() !== MONAD_MARKETPLACE.toLowerCase()) {
          console.log(`      - "ERC721: transfer from incorrect owner" (NFT not in marketplace)`);
        }
      }
      
    } catch (error) {
      console.error(`\n❌ Error checking NFT:`, error.message);
    }
  }
  
  console.log(`\n${'='.repeat(80)}\n`);
}

checkMonadMarketplace().catch(console.error);
