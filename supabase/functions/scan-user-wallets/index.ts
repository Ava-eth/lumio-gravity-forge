import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const GRAVITY_RPC = 'https://rpc.gravity.xyz'

const ERC721_TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const ERC1155_TRANSFER_SINGLE_TOPIC = '0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62'

serve(async (req) => {
  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    console.log('🚀 Starting user wallet scan...')

    // Fetch all user wallets
    const { data: users, error: usersError } = await supabaseClient
      .from('users')
      .select('wallet_address')
      .not('wallet_address', 'is', null)
      .limit(50) // Process 50 users per cron run to avoid timeout

    if (usersError) {
      throw usersError
    }

    if (!users || users.length === 0) {
      return new Response(
        JSON.stringify({ message: 'No users found', scanned: 0 }),
        { headers: { 'Content-Type': 'application/json' } }
      )
    }

    console.log(`Found ${users.length} wallets to scan`)

    let totalCollectionsFound = 0
    let totalNewCollections = 0

    for (const user of users) {
      const walletAddress = user.wallet_address.toLowerCase()
      console.log(`Scanning wallet: ${walletAddress}`)

      try {
        // Get latest block
        const blockResponse = await fetch(GRAVITY_RPC, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            method: 'eth_blockNumber',
            params: [],
            id: 1
          })
        })
        const blockData = await blockResponse.json()
        const latestBlock = parseInt(blockData.result, 16)
        const fromBlock = Math.max(0, latestBlock - 100000)

        // Query ERC721 Transfer events where wallet is recipient
        const logsResponse = await fetch(GRAVITY_RPC, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            method: 'eth_getLogs',
            params: [{
              fromBlock: `0x${fromBlock.toString(16)}`,
              toBlock: 'latest',
              topics: [
                ERC721_TRANSFER_TOPIC,
                null,
                `0x000000000000000000000000${walletAddress.slice(2)}`
              ]
            }],
            id: 2
          })
        })
        const logsData = await logsResponse.json()
        const logs = logsData.result || []

        console.log(`Found ${logs.length} NFT transfer events`)

        const collectionsFound = new Set<string>()

        for (const log of logs) {
          if (log.address) {
            collectionsFound.add(log.address.toLowerCase())
          }
        }

        // Also check ERC1155
        const logs1155Response = await fetch(GRAVITY_RPC, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            method: 'eth_getLogs',
            params: [{
              fromBlock: `0x${fromBlock.toString(16)}`,
              toBlock: 'latest',
              topics: [
                ERC1155_TRANSFER_SINGLE_TOPIC,
                null,
                null,
                `0x000000000000000000000000${walletAddress.slice(2)}`
              ]
            }],
            id: 3
          })
        })
        const logs1155Data = await logs1155Response.json()
        const logs1155 = logs1155Data.result || []

        console.log(`Found ${logs1155.length} ERC1155 transfer events`)

        for (const log of logs1155) {
          if (log.address) {
            collectionsFound.add(log.address.toLowerCase())
          }
        }

        // Upsert collections to database
        for (const collectionAddr of collectionsFound) {
          const { error: upsertError } = await supabaseClient
            .from('public_contracts')
            .upsert({
              contract_address: collectionAddr,
              contract_type: 'ERC721', // Default, will be refined later
              metadata: {
                discoveredVia: 'user-wallet-scan',
                walletAddress: user.wallet_address
              }
            }, {
              onConflict: 'contract_address'
            })

          if (!upsertError) {
            totalNewCollections++
          }
        }

        totalCollectionsFound += collectionsFound.size

      } catch (error) {
        console.error(`Error scanning wallet ${walletAddress}:`, error)
      }

      // Small delay between wallets
      await new Promise(resolve => setTimeout(resolve, 1000))
    }

    console.log(`✅ Scan complete: ${totalCollectionsFound} collections, ${totalNewCollections} new`)

    return new Response(
      JSON.stringify({
        success: true,
        walletsScanned: users.length,
        collectionsFound: totalCollectionsFound,
        newCollections: totalNewCollections
      }),
      { headers: { 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Error in wallet scan:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
})
