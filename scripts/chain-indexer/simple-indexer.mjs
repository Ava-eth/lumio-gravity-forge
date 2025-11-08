// Simple NFT Collection Indexer - Standalone version without path aliases
// Run with: node scripts/chain-indexer/simple-indexer.mjs

import { createClient } from '@supabase/supabase-js'
import { createPublicClient, http } from 'viem'

const SUPABASE_URL = "https://qgpfqigfgnlexepgkncd.supabase.co"
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E"

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

const gravityChain = {
  id: 1625,
  name: 'Gravity Alpha Mainnet',
  nativeCurrency: { decimals: 18, name: 'Gravity', symbol: 'G.' },
  rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } }
}

const publicClient = createPublicClient({
  chain: gravityChain,
  transport: http()
})

const ERC721_TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const ERC1155_TRANSFER_SINGLE_TOPIC = '0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62'

async function scanWallet(walletAddress) {
  console.log(`\n🔍 Scanning wallet: ${walletAddress}\n`)
  
  const latest = Number(await publicClient.getBlockNumber())
  const scanRange = 10000 // Scan last 10k blocks instead of 50k
  const chunkSize = 2000 // RPC limit is 2K blocks per request
  const fromBlock = Math.max(0, latest - scanRange)
  
  console.log(`📊 Scanning blocks ${fromBlock} to ${latest} (in ${chunkSize} block chunks)`)
  
  const collectionsFound = new Set()
  
  try {
    // Scan in chunks to avoid RPC limits
    for (let start = fromBlock; start <= latest; start += chunkSize) {
      const end = Math.min(start + chunkSize - 1, latest)
      console.log(`\n� Processing blocks ${start} to ${end}`)
      
      // Query ERC721 Transfer events
      const erc721Logs = await publicClient.getLogs({
        fromBlock: BigInt(start),
        toBlock: BigInt(end),
        topics: [
          ERC721_TRANSFER_TOPIC,
          null,
          `0x000000000000000000000000${walletAddress.slice(2).toLowerCase()}`
        ]
      })
      
      console.log(`   ERC721: ${erc721Logs.length} transfers`)
      
      for (const log of erc721Logs) {
        if (log.address) {
          collectionsFound.add(log.address.toLowerCase())
        }
      }
      
      // Query ERC1155 Transfer events
      const erc1155Logs = await publicClient.getLogs({
        fromBlock: BigInt(start),
        toBlock: BigInt(end),
        topics: [
          ERC1155_TRANSFER_SINGLE_TOPIC,
          null,
          null,
          `0x000000000000000000000000${walletAddress.slice(2).toLowerCase()}`
        ]
      })
      
      console.log(`   ERC1155: ${erc1155Logs.length} transfers`)
      
      for (const log of erc1155Logs) {
        if (log.address) {
          collectionsFound.add(log.address.toLowerCase())
        }
      }
      
      // Small delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 500))
    }
    
    console.log(`\n✨ Total unique collections found: ${collectionsFound.size}`)
    
    // Upsert to database
    let successCount = 0
    let errorCount = 0
    
    console.log('\n💾 Upserting to database...')
    for (const addr of collectionsFound) {
      const { error } = await supabase
        .from('public_contracts')
        .upsert({
          contract_address: addr,
          contract_type: 'ERC721',
          metadata: {
            discoveredVia: 'wallet-scan',
            walletAddress: walletAddress,
            timestamp: new Date().toISOString()
          },
          first_seen_block: latest
        }, {
          onConflict: 'contract_address'
        })
      
      if (error) {
        console.error(`   ❌ Error: ${addr} - ${error.message}`)
        errorCount++
      } else {
        console.log(`   ✅ Upserted: ${addr}`)
        successCount++
      }
    }
    
    console.log(`\n📈 Results:`)
    console.log(`   Success: ${successCount}`)
    console.log(`   Errors: ${errorCount}`)
    
  } catch (error) {
    console.error('❌ Error scanning wallet:', error.message)
  }
}

async function scanKnownContracts() {
  console.log('\n🎯 Adding known LUMIO contracts...\n')
  
  const knownContracts = [
    { address: '0x445C9Eb92Ae7451144C6d32068274fBd8d1d6bcD', name: 'NFT Factory', type: 'ERC721' },
    { address: '0xAa5528414ce0088f401B8E6553f94c64D36522a9', name: 'Marketplace', type: 'ERC721' },
    { address: '0x03d6d90635454adc650ebbf2e7f3cc6cbe3ce5c0', name: 'SBT Factory', type: 'ERC721' }
  ]
  
  for (const contract of knownContracts) {
    const { error } = await supabase
      .from('public_contracts')
      .upsert({
        contract_address: contract.address.toLowerCase(),
        contract_name: contract.name,
        contract_type: contract.type,
        is_verified: true,
        metadata: {
          discoveredVia: 'manual-seed',
          source: 'lumio-core-contracts'
        }
      }, {
        onConflict: 'contract_address'
      })
    
    if (error) {
      console.log(`❌ ${contract.name}: ${error.message}`)
    } else {
      console.log(`✅ ${contract.name}: ${contract.address}`)
    }
  }
}

async function checkDatabase() {
  console.log('\n🔍 Checking database status...\n')
  
  const { count, error } = await supabase
    .from('public_contracts')
    .select('*', { count: 'exact', head: true })
  
  if (error) {
    console.error('❌ Database error:', error.message)
    return
  }
  
  console.log(`📊 Total contracts in database: ${count || 0}`)
  
  if (count > 0) {
    const { data } = await supabase
      .from('public_contracts')
      .select('contract_address, contract_name, contract_type, created_at')
      .order('created_at', { ascending: false })
      .limit(10)
    
    console.log('\n📋 Recent contracts:')
    data?.forEach(c => {
      console.log(`   - ${c.contract_address} (${c.contract_type}) ${c.contract_name || 'Unnamed'}`)
    })
  }
}

// Main CLI
const args = process.argv.slice(2)
const command = args[0]

if (command === 'check') {
  await checkDatabase()
} else if (command === 'seed') {
  await scanKnownContracts()
  await checkDatabase()
} else if (command === 'scan' && args[1]) {
  await scanWallet(args[1])
  await checkDatabase()
} else {
  console.log(`
LUMIO NFT Collection Indexer
==============================

Usage:
  node scripts/chain-indexer/simple-indexer.mjs check
  node scripts/chain-indexer/simple-indexer.mjs seed
  node scripts/chain-indexer/simple-indexer.mjs scan <wallet-address>

Commands:
  check  - Check how many contracts are in the database
  seed   - Add known LUMIO contracts to database
  scan   - Scan a specific wallet for NFT collections

Examples:
  node scripts/chain-indexer/simple-indexer.mjs check
  node scripts/chain-indexer/simple-indexer.mjs seed
  node scripts/chain-indexer/simple-indexer.mjs scan 0x1234...
`)
}
