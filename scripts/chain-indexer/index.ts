import { createPublicClient, http } from 'viem'
import { gravityChain } from '@/config/wagmi'
import { supabase } from '@/integrations/supabase/client'

// Minimal ABI for supportsInterface and optional name/symbol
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

async function detectStandard(address: `0x${string}`) {
  try {
    // Try ERC165 supportsInterface calls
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

async function upsertContract(address: string, contractType: string | null, firstSeenBlock: number | null, metadata: any = {}) {
  const row = {
    contract_address: address.toLowerCase(),
    contract_type: contractType || 'ERC721',
    first_seen_block: firstSeenBlock,
    metadata
  }

  const { data, error } = await supabase
    .from('public_contracts')
    .upsert(row, { onConflict: 'contract_address' })

  if (error) console.error('Supabase upsert error', error)
  else console.log('Upserted', address, 'as', contractType || 'unknown')
}

async function indexRange(fromBlock: number, toBlock: number) {
  console.log(`Indexing blocks ${fromBlock} -> ${toBlock}`)
  for (let b = fromBlock; b <= toBlock; b++) {
    try {
      const block = await publicClient.getBlock({ blockNumber: BigInt(b), includeTransactions: true })
      if (!block || !block.transactions) continue

      for (const tx of block.transactions as any[]) {
        // In blocks with full transactions, a contract creation has null "to"
        if (!tx.to) {
          try {
            const receipt = await publicClient.getTransactionReceipt({ hash: tx.hash })
            const contractAddress = receipt.contractAddress
            if (!contractAddress) continue

            // Detect standard
            const std = await detectStandard(contractAddress as `0x${string}`)

            await upsertContract(contractAddress as string, std, b, { txHash: tx.hash })
          } catch (err) {
            console.error('Receipt/read error', err)
          }
        }
      }
    } catch (err) {
      console.error('Block fetch error', b, err)
    }
  }
}

async function main() {
  const latest = Number(await publicClient.getBlockNumber())

  // Basic checkpointing in Supabase: try to find max(first_seen_block)
  const { data: maxRow, error } = await supabase
    .from('public_contracts')
    .select('first_seen_block')
    .order('first_seen_block', { ascending: false })
    .limit(1)

  let fromBlock = 0
  if (maxRow && maxRow.length > 0 && maxRow[0].first_seen_block) {
    fromBlock = Number(maxRow[0].first_seen_block) + 1
  } else {
    // If table empty, start from a reasonable recent block to avoid scanning genesis (adjustable)
    fromBlock = Math.max(0, latest - 50_000)
  }

  const batch = 200
  for (let start = fromBlock; start <= latest; start += batch) {
    const end = Math.min(latest, start + batch - 1)
    await indexRange(start, end)
  }

  console.log('Indexing complete up to', latest)
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e)
    process.exit(1)
  })
}

export default main
