// Batch User Wallet Scanner - Scans ALL existing users comprehensively
// Run with: node scripts/chain-indexer/batch-user-scanner.mjs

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
const ERC1155_TRANSFER_BATCH_TOPIC = '0x4a39dc06d4c0dbc64b70af90fd698a233a518aa5d07e595d983b8c0526c8f7fb'

async function scanWalletComprehensive(walletAddress, userName = 'Unknown') {
  console.log(`\n${'='.repeat(60)}`)
  console.log(`🔍 Scanning: ${userName} (${walletAddress})`)
  console.log('='.repeat(60))
  
  const latest = Number(await publicClient.getBlockNumber())
  
  // Scan more history - last 100K blocks in 2K chunks
  const scanRange = 100000 
  const chunkSize = 2000
  const fromBlock = Math.max(0, latest - scanRange)
  
  console.log(`📊 Block range: ${fromBlock} → ${latest} (${scanRange.toLocaleString()} blocks)`)
  console.log(`⚙️  Chunk size: ${chunkSize} blocks\n`)
  
  const collectionsFound = new Set()
  let totalERC721Transfers = 0
  let totalERC1155Transfers = 0
  let chunksProcessed = 0
  const totalChunks = Math.ceil((latest - fromBlock + 1) / chunkSize)
  
  try {
    for (let start = fromBlock; start <= latest; start += chunkSize) {
      const end = Math.min(start + chunkSize - 1, latest)
      chunksProcessed++
      
      process.stdout.write(`\r📦 Chunk ${chunksProcessed}/${totalChunks} [${start}-${end}] `)
      
      // ERC721 Transfer events
      try {
        const erc721Logs = await publicClient.getLogs({
          fromBlock: BigInt(start),
          toBlock: BigInt(end),
          topics: [
            ERC721_TRANSFER_TOPIC,
            null,
            `0x000000000000000000000000${walletAddress.slice(2).toLowerCase()}`
          ]
        })
        
        totalERC721Transfers += erc721Logs.length
        
        for (const log of erc721Logs) {
          if (log.address) {
            collectionsFound.add(log.address.toLowerCase())
          }
        }
      } catch (e) {
        console.error(`\n   ⚠️  ERC721 error at block ${start}: ${e.message}`)
      }
      
      // ERC1155 TransferSingle events
      try {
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
        
        totalERC1155Transfers += erc1155Logs.length
        
        for (const log of erc1155Logs) {
          if (log.address) {
            collectionsFound.add(log.address.toLowerCase())
          }
        }
      } catch (e) {
        console.error(`\n   ⚠️  ERC1155 Single error at block ${start}: ${e.message}`)
      }
      
      // ERC1155 TransferBatch events
      try {
        const erc1155BatchLogs = await publicClient.getLogs({
          fromBlock: BigInt(start),
          toBlock: BigInt(end),
          topics: [
            ERC1155_TRANSFER_BATCH_TOPIC,
            null,
            null,
            `0x000000000000000000000000${walletAddress.slice(2).toLowerCase()}`
          ]
        })
        
        totalERC1155Transfers += erc1155BatchLogs.length
        
        for (const log of erc1155BatchLogs) {
          if (log.address) {
            collectionsFound.add(log.address.toLowerCase())
          }
        }
      } catch (e) {
        console.error(`\n   ⚠️  ERC1155 Batch error at block ${start}: ${e.message}`)
      }
      
      // Rate limiting
      await new Promise(resolve => setTimeout(resolve, 200))
    }
    
    console.log(`\n\n📈 Transfer Events Found:`)
    console.log(`   ERC721: ${totalERC721Transfers.toLocaleString()}`)
    console.log(`   ERC1155: ${totalERC1155Transfers.toLocaleString()}`)
    console.log(`   Total: ${(totalERC721Transfers + totalERC1155Transfers).toLocaleString()}`)
    console.log(`\n✨ Unique Collections: ${collectionsFound.size}`)
    
    // Upsert to database
    if (collectionsFound.size > 0) {
      console.log(`\n💾 Upserting to database...`)
      let successCount = 0
      let errorCount = 0
      
      for (const addr of collectionsFound) {
        const { error } = await supabase
          .from('public_contracts')
          .upsert({
            contract_address: addr,
            contract_type: 'ERC721',
            metadata: {
              discoveredVia: 'batch-user-scan',
              walletAddress: walletAddress,
              userName: userName,
              timestamp: new Date().toISOString(),
              scanRange: scanRange
            },
            first_seen_block: latest
          }, {
            onConflict: 'contract_address'
          })
        
        if (error) {
          errorCount++
          if (errorCount <= 5) {
            console.log(`   ❌ ${addr}: ${error.message}`)
          }
        } else {
          successCount++
        }
      }
      
      console.log(`\n📊 Database Results:`)
      console.log(`   ✅ Success: ${successCount}`)
      if (errorCount > 0) {
        console.log(`   ❌ Errors: ${errorCount}`)
      }
    } else {
      console.log(`\n⚠️  No collections found for this wallet`)
    }
    
    return {
      collections: collectionsFound.size,
      transfers: totalERC721Transfers + totalERC1155Transfers,
      success: true
    }
    
  } catch (error) {
    console.error(`\n❌ Fatal error scanning wallet: ${error.message}`)
    return {
      collections: 0,
      transfers: 0,
      success: false,
      error: error.message
    }
  }
}

async function batchScanAllUsers() {
  console.log('\n╔══════════════════════════════════════════════════════╗')
  console.log('║     BATCH USER WALLET SCANNER - COMPREHENSIVE        ║')
  console.log('╚══════════════════════════════════════════════════════╝\n')
  
  // Fetch all users
  console.log('📥 Fetching users from database...')
  const { data: users, error } = await supabase
    .from('users')
    .select('wallet_address, display_name, created_at')
    .not('wallet_address', 'is', null)
    .order('created_at', { ascending: true })
  
  if (error) {
    console.error('❌ Error fetching users:', error.message)
    return
  }
  
  if (!users || users.length === 0) {
    console.log('⚠️  No users found in database')
    return
  }
  
  console.log(`\n✅ Found ${users.length} users to scan\n`)
  
  const stats = {
    totalUsers: users.length,
    scanned: 0,
    failed: 0,
    totalCollections: 0,
    totalTransfers: 0
  }
  
  const startTime = Date.now()
  
  for (let i = 0; i < users.length; i++) {
    const user = users[i]
    const userName = user.display_name || `User_${user.wallet_address.slice(0, 8)}`
    
    console.log(`\n[${ i + 1}/${users.length}] Processing ${userName}...`)
    
    const result = await scanWalletComprehensive(user.wallet_address, userName)
    
    if (result.success) {
      stats.scanned++
      stats.totalCollections += result.collections
      stats.totalTransfers += result.transfers
    } else {
      stats.failed++
    }
    
    // Progress update
    const elapsed = ((Date.now() - startTime) / 1000 / 60).toFixed(1)
    const remaining = users.length - (i + 1)
    const avgTimePerUser = (Date.now() - startTime) / (i + 1) / 1000 / 60
    const estimatedRemaining = (remaining * avgTimePerUser).toFixed(1)
    
    console.log(`\n⏱️  Elapsed: ${elapsed}m | Est. remaining: ${estimatedRemaining}m`)
    console.log(`📊 Progress: ${stats.scanned} scanned, ${stats.failed} failed, ${stats.totalCollections} collections`)
    
    // Delay between users to be nice to RPC
    if (i < users.length - 1) {
      console.log(`\n⏸️  Waiting 3 seconds before next user...\n`)
      await new Promise(resolve => setTimeout(resolve, 3000))
    }
  }
  
  // Final summary
  const totalTime = ((Date.now() - startTime) / 1000 / 60).toFixed(1)
  
  console.log('\n\n' + '='.repeat(60))
  console.log('🎉 BATCH SCAN COMPLETE!')
  console.log('='.repeat(60))
  console.log(`\n📊 Final Statistics:`)
  console.log(`   👥 Users scanned: ${stats.scanned} / ${stats.totalUsers}`)
  console.log(`   ❌ Failed: ${stats.failed}`)
  console.log(`   🎨 Total collections discovered: ${stats.totalCollections}`)
  console.log(`   📝 Total transfer events: ${stats.totalTransfers.toLocaleString()}`)
  console.log(`   ⏱️  Total time: ${totalTime} minutes`)
  console.log(`   ⚡ Avg time per user: ${(parseFloat(totalTime) / stats.totalUsers).toFixed(2)}m`)
  
  // Check final database count
  const { count } = await supabase
    .from('public_contracts')
    .select('*', { count: 'exact', head: true })
  
  console.log(`\n💾 Database Status:`)
  console.log(`   Total contracts in DB: ${count}`)
  console.log('\n✨ Scan complete! Open Market is now fully populated.\n')
}

// CLI
batchScanAllUsers().catch(console.error)
