import { createPublicClient, http, getAddress, Log } from 'viem'
import { gravityChain } from '@/config/wagmi'
import { supabase } from '@/integrations/supabase/client'

// ERC721 Transfer event signature: Transfer(address,address,uint256)
const ERC721_TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
// ERC1155 TransferSingle event signature: TransferSingle(address,address,address,uint256,uint256)
const ERC1155_TRANSFER_SINGLE_TOPIC = '0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62'
// ERC1155 TransferBatch event signature: TransferBatch(address,address,address,uint256[],uint256[])
const ERC1155_TRANSFER_BATCH_TOPIC = '0x4a39dc06d4c0dbc64b70af90fd698a233a518aa5d07e595d983b8c0526c8f7fb'

const ERC165_ABI = [{
  name: 'supportsInterface',
  type: 'function',
  stateMutability: 'view',
  inputs: [{ name: 'interfaceId', type: 'bytes4' }],
  outputs: [{ name: '', type: 'bool' }]
}]

const publicClient = createPublicClient({
  chain: gravityChain,
  transport: http()
})

const ERC721_INTERFACE = '0x80ac58cd'
const ERC1155_INTERFACE = '0xd9b67a26'

async function detectStandard(address: `0x${string}`): Promise<string | null> {
  try {
    const is721 = await publicClient.readContract({
      address,
      abi: ERC165_ABI as any,
      functionName: 'supportsInterface',
      args: [ERC721_INTERFACE]
    } as any)
    if (is721 === true) return 'ERC721'
  } catch (e) {
    // ignore
  }

  try {
    const is1155 = await publicClient.readContract({
      address,
      abi: ERC165_ABI as any,
      functionName: 'supportsInterface',
      args: [ERC1155_INTERFACE]
    } as any)
    if (is1155 === true) return 'ERC1155'
  } catch (e) {
    // ignore
  }

  return null
}

async function upsertContract(
  address: string, 
  contractType: string | null, 
  metadata: any = {}
) {
  const row = {
    contract_address: address.toLowerCase(),
    contract_type: contractType || 'ERC721',
    metadata
  }

  const { error } = await supabase
    .from('public_contracts')
    .upsert(row, { onConflict: 'contract_address' })

  if (error) {
    console.error('Supabase upsert error', error)
    return false
  } else {
    console.log('✅ Upserted', address, 'as', contractType || 'unknown')
    return true
  }
}

/**
 * Scan a wallet address for all NFT holdings by querying Transfer events
 * where the wallet is the recipient (to address)
 */
export async function scanWalletForNFTs(walletAddress: string): Promise<{
  collections: string[];
  totalNFTs: number;
  newCollections: number;
}> {
  console.log(`\n🔍 Scanning wallet: ${walletAddress}`)
  
  const latest = Number(await publicClient.getBlockNumber())
  
  // Scan recent blocks (adjust range as needed - scanning full history is expensive)
  // For production, you'd want to scan in chunks or use an indexing service
  const fromBlock = Math.max(0, latest - 100000) // Last ~100k blocks
  
  const collectionsFound = new Set<string>()
  let newCollectionsCount = 0
  
  try {
    // Query ERC721 Transfer events where wallet is recipient (topic3)
    console.log(`📡 Fetching ERC721 transfers to ${walletAddress}...`)
    const erc721Logs = await publicClient.getLogs({
      fromBlock: BigInt(fromBlock),
      toBlock: 'latest',
      topics: [
        ERC721_TRANSFER_TOPIC,
        null, // from (any)
        `0x000000000000000000000000${walletAddress.slice(2).toLowerCase()}` // to (padded)
      ]
    })
    
    console.log(`Found ${erc721Logs.length} ERC721 transfer events`)
    
    for (const log of erc721Logs) {
      if (log.address) {
        const collectionAddr = log.address.toLowerCase()
        collectionsFound.add(collectionAddr)
        
        // Detect standard and upsert
        const standard = await detectStandard(log.address as `0x${string}`)
        const success = await upsertContract(
          collectionAddr, 
          standard || 'ERC721',
          { discoveredVia: 'wallet-scan', walletAddress }
        )
        if (success) newCollectionsCount++
      }
    }
    
    // Query ERC1155 TransferSingle events where wallet is recipient (topic3)
    console.log(`📡 Fetching ERC1155 transfers to ${walletAddress}...`)
    const erc1155SingleLogs = await publicClient.getLogs({
      fromBlock: BigInt(fromBlock),
      toBlock: 'latest',
      topics: [
        ERC1155_TRANSFER_SINGLE_TOPIC,
        null, // operator
        null, // from
        `0x000000000000000000000000${walletAddress.slice(2).toLowerCase()}` // to
      ]
    })
    
    console.log(`Found ${erc1155SingleLogs.length} ERC1155 transfer events`)
    
    for (const log of erc1155SingleLogs) {
      if (log.address) {
        const collectionAddr = log.address.toLowerCase()
        collectionsFound.add(collectionAddr)
        
        const standard = await detectStandard(log.address as `0x${string}`)
        const success = await upsertContract(
          collectionAddr, 
          standard || 'ERC1155',
          { discoveredVia: 'wallet-scan', walletAddress }
        )
        if (success) newCollectionsCount++
      }
    }
    
    // Also check TransferBatch events
    const erc1155BatchLogs = await publicClient.getLogs({
      fromBlock: BigInt(fromBlock),
      toBlock: 'latest',
      topics: [
        ERC1155_TRANSFER_BATCH_TOPIC,
        null,
        null,
        `0x000000000000000000000000${walletAddress.slice(2).toLowerCase()}`
      ]
    })
    
    console.log(`Found ${erc1155BatchLogs.length} ERC1155 batch transfer events`)
    
    for (const log of erc1155BatchLogs) {
      if (log.address) {
        const collectionAddr = log.address.toLowerCase()
        collectionsFound.add(collectionAddr)
        
        const standard = await detectStandard(log.address as `0x${string}`)
        const success = await upsertContract(
          collectionAddr, 
          standard || 'ERC1155',
          { discoveredVia: 'wallet-scan', walletAddress }
        )
        if (success) newCollectionsCount++
      }
    }
    
  } catch (error) {
    console.error('Error scanning wallet:', error)
  }
  
  const totalNFTs = collectionsFound.size
  
  console.log(`\n✨ Scan complete:`)
  console.log(`   - Collections found: ${totalNFTs}`)
  console.log(`   - New collections added: ${newCollectionsCount}`)
  
  return {
    collections: Array.from(collectionsFound),
    totalNFTs,
    newCollections: newCollectionsCount
  }
}

/**
 * Scan multiple wallets (e.g., all users from database)
 */
export async function scanAllUserWallets(): Promise<void> {
  console.log('\n🚀 Starting scan of all user wallets...\n')
  
  // Fetch all user wallet addresses from database
  const { data: users, error } = await supabase
    .from('users')
    .select('wallet_address')
    .not('wallet_address', 'is', null)
  
  if (error) {
    console.error('Error fetching users:', error)
    return
  }
  
  if (!users || users.length === 0) {
    console.log('No users found to scan')
    return
  }
  
  console.log(`Found ${users.length} user wallets to scan\n`)
  
  let totalCollections = 0
  let totalNewCollections = 0
  
  for (const user of users) {
    try {
      const result = await scanWalletForNFTs(user.wallet_address)
      totalCollections += result.totalNFTs
      totalNewCollections += result.newCollections
      
      // Add delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 2000))
    } catch (error) {
      console.error(`Error scanning wallet ${user.wallet_address}:`, error)
    }
  }
  
  console.log(`\n🎉 All wallets scanned!`)
  console.log(`   - Total collections discovered: ${totalCollections}`)
  console.log(`   - New collections added: ${totalNewCollections}`)
}

// CLI interface
if (require.main === module) {
  const args = process.argv.slice(2)
  
  if (args[0] === 'all') {
    // Scan all users from database
    scanAllUserWallets().catch(console.error)
  } else if (args[0]) {
    // Scan specific wallet address
    scanWalletForNFTs(args[0]).catch(console.error)
  } else {
    console.log('Usage:')
    console.log('  ts-node wallet-scanner.ts <wallet-address>')
    console.log('  ts-node wallet-scanner.ts all')
  }
}
