import { createPublicClient, http, webSocket } from 'viem'
import { gravityChain } from '@/config/wagmi'
import { supabase } from '@/integrations/supabase/client'

// Event signatures
const ERC721_TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const ERC1155_TRANSFER_SINGLE_TOPIC = '0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62'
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

async function recordContract(
  address: string,
  contractType: string | null,
  blockNumber: number
) {
  const { error } = await supabase
    .from('public_contracts')
    .upsert({
      contract_address: address.toLowerCase(),
      contract_type: contractType || 'ERC721',
      first_seen_block: blockNumber,
      metadata: {
        discoveredVia: 'event-listener',
        timestamp: new Date().toISOString()
      }
    }, {
      onConflict: 'contract_address'
    })

  if (error) {
    console.error('Error recording contract:', error)
  } else {
    console.log(`✅ Recorded contract: ${address} (${contractType})`)
  }
}

/**
 * Listen for Transfer events in real-time and auto-discover collections
 */
export async function startEventListener() {
  console.log('🎧 Starting real-time event listener...\n')

  const knownCollections = new Set<string>()

  // Get current block to start from
  let lastProcessedBlock = Number(await publicClient.getBlockNumber())
  console.log(`Starting from block: ${lastProcessedBlock}\n`)

  // Poll for new blocks and process logs
  const pollInterval = 12000 // 12 seconds (Gravity block time)

  setInterval(async () => {
    try {
      const currentBlock = Number(await publicClient.getBlockNumber())

      if (currentBlock > lastProcessedBlock) {
        console.log(`📦 New block(s): ${lastProcessedBlock + 1} -> ${currentBlock}`)

        // Fetch logs for the new block range
        const logs = await publicClient.getLogs({
          fromBlock: BigInt(lastProcessedBlock + 1),
          toBlock: BigInt(currentBlock),
          topics: [
            [
              ERC721_TRANSFER_TOPIC,
              ERC1155_TRANSFER_SINGLE_TOPIC,
              ERC1155_TRANSFER_BATCH_TOPIC
            ]
          ]
        })

        console.log(`   Found ${logs.length} transfer events`)

        // Extract unique collection addresses
        const newCollections: string[] = []

        for (const log of logs) {
          if (log.address) {
            const addr = log.address.toLowerCase()
            if (!knownCollections.has(addr)) {
              knownCollections.add(addr)
              newCollections.push(addr)
            }
          }
        }

        // Process new collections
        if (newCollections.length > 0) {
          console.log(`   🆕 Discovered ${newCollections.length} new collections`)

          for (const addr of newCollections) {
            try {
              const standard = await detectStandard(addr as `0x${string}`)
              await recordContract(addr, standard, currentBlock)
            } catch (error) {
              console.error(`   Error processing ${addr}:`, error)
            }
          }
        }

        lastProcessedBlock = currentBlock
      }
    } catch (error) {
      console.error('Error in event listener loop:', error)
    }
  }, pollInterval)

  console.log('✨ Event listener running. Press Ctrl+C to stop.\n')
}

// CLI interface
if (require.main === module) {
  console.log('╔══════════════════════════════════════════╗')
  console.log('║   Gravity Chain Event Listener v1.0     ║')
  console.log('║   Auto-discovering NFT Collections       ║')
  console.log('╚══════════════════════════════════════════╝\n')

  startEventListener().catch(console.error)

  // Graceful shutdown
  process.on('SIGINT', () => {
    console.log('\n\n👋 Shutting down event listener...')
    process.exit(0)
  })
}

export default startEventListener
