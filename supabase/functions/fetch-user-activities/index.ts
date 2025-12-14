import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const GRAVITY_RPC = 'https://rpc.gravity.xyz'
const MARKETPLACE_ADDRESS = '0xAa5528414ce0088f401B8E6553f94c64D36522a9'
const FACTORY_ADDRESS = '0x445C9Eb92Ae7451144C6d32068274fBd8d1d6bcD'

// Event signatures for marketplace events
const EVENT_SIGNATURES = {
  NFTListed: '0x8567d87c71cf5c9b3e4c1c1d8b3a82e6f6fc7e7f8e4d9c7e0f1a2b3c4d5e6f7a', // Example
  NFTSold: '0x7c98e53e8c5c6f5f8e4c1c1d8b3a82e6f6fc7e7f8e4d9c7e0f1a2b3c4d5e6f7b',
  AuctionCreated: '0x6c89e43e7c4c5f4f7e3c0c0d7b2a71e5f5fc6e6f7e3d8c6e0f0a1b2c3d4e5f6c',
  BidPlaced: '0x5b78d32e6c3c4e3f6e2b0b0c6a1a60e4e4fb5e5f6e2d7b5e0e0a0b1c2d3e4f5d',
  CollectionDeployed: '0x4a67c21e5b2b3d2f5d1a0a0b5909e3d3e3fa4e4f5e1c6a4e0d09000a0b1c2d3e4e',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const { walletAddress, fromBlock = 'latest', toBlock = 'latest' } = await req.json()
    
    if (!walletAddress) {
      console.error('No wallet address provided')
      return new Response(
        JSON.stringify({ error: 'Wallet address is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    console.log(`Fetching activities for wallet: ${walletAddress}`)

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Get user ID from wallet address
    console.log('Looking up user in database...')
    const { data: user, error: userError } = await supabaseClient
      .from('users')
      .select('id')
      .eq('wallet_address', walletAddress.toLowerCase())
      .single()

    if (userError) {
      console.error('Error fetching user:', userError)
      return new Response(
        JSON.stringify({ error: 'Database error', details: userError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (!user) {
      console.log('User not found in database')
      return new Response(
        JSON.stringify({ error: 'User not found', message: 'Please ensure your wallet is connected' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    console.log(`Found user ID: ${user.id}`)

    // Get latest block number first
    console.log('Getting latest block number...')
    const latestBlockNum = await getLatestBlockNumber()
    if (!latestBlockNum) {
      console.error('Failed to get latest block number')
      return new Response(
        JSON.stringify({ error: 'Failed to connect to blockchain' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
    
    // Calculate block range (last 1000 blocks or less)
    const blockRange = 1000
    const fromBlockNum = Math.max(0, latestBlockNum - blockRange)
    const fromBlockHex = '0x' + fromBlockNum.toString(16)
    const toBlockHex = '0x' + latestBlockNum.toString(16)
    
    console.log(`Fetching logs from block ${fromBlockNum} to ${latestBlockNum}`)

    // Fetch marketplace events
    console.log('Fetching marketplace logs...')
    const marketplaceLogs = await fetchLogs(MARKETPLACE_ADDRESS, fromBlockHex, toBlockHex)
    console.log(`Found ${marketplaceLogs.length} marketplace logs`)
    
    // Fetch factory events
    console.log('Fetching factory logs...')
    const factoryLogs = await fetchLogs(FACTORY_ADDRESS, fromBlockHex, toBlockHex)
    console.log(`Found ${factoryLogs.length} factory logs`)
    
    // Parse and store activities
    console.log('Parsing logs...')
    const activities = []
    
    // Parse marketplace logs
    for (const log of marketplaceLogs) {
      try {
        const activity = await parseMarketplaceLog(log, walletAddress, supabaseClient, user.id)
        if (activity) activities.push(activity)
      } catch (err) {
        console.error('Error parsing marketplace log:', err)
      }
    }
    
    // Parse factory logs
    for (const log of factoryLogs) {
      try {
        const activity = await parseFactoryLog(log, walletAddress, supabaseClient, user.id)
        if (activity) activities.push(activity)
      } catch (err) {
        console.error('Error parsing factory log:', err)
      }
    }

    console.log(`Parsed ${activities.length} activities`)

    // Store activities in database
    if (activities.length > 0) {
      console.log('Storing activities in database...')
      const { error: insertError } = await supabaseClient
        .from('activities')
        .insert(activities)

      if (insertError) {
        console.error('Error storing activities:', insertError)
        // Don't fail, just log the error
      } else {
        console.log('Successfully stored activities')
      }
    }

    console.log(`Successfully processed ${activities.length} activities for ${walletAddress}`)

    return new Response(
      JSON.stringify({ 
        success: true, 
        activities: activities.length,
        message: `Found ${activities.length} activities`,
        blockRange: `${fromBlockNum} to ${latestBlockNum}`
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error: unknown) {
    console.error('Error fetching activities:', error)
    const err = error instanceof Error ? error : new Error('Unknown error');
    console.error('Stack trace:', err.stack)
    return new Response(
      JSON.stringify({ 
        error: err.message || 'Unknown error',
        details: String(error),
        stack: err.stack
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})

async function getLatestBlockNumber(): Promise<number | null> {
  try {
    const response = await fetch(GRAVITY_RPC, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'eth_blockNumber',
        params: []
      })
    })

    const data = await response.json()
    if (data.result) {
      return parseInt(data.result, 16)
    }
    return null
  } catch (error) {
    console.error('Error fetching latest block:', error)
    return null
  }
}

async function fetchLogs(contractAddress: string, fromBlock: string, toBlock: string) {
  try {
    const response = await fetch(GRAVITY_RPC, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'eth_getLogs',
        params: [{
          address: contractAddress,
          fromBlock,
          toBlock
        }]
      })
    })

    const data = await response.json()
    return data.result || []
  } catch (error) {
    console.error(`Error fetching logs for ${contractAddress}:`, error)
    return []
  }
}

async function parseMarketplaceLog(log: any, walletAddress: string, supabase: any, userId: string) {
  try {
    const topics = log.topics
    if (!topics || topics.length === 0) return null

    const eventSignature = topics[0]
    const txHash = log.transactionHash
    
    // Get transaction receipt for more details
    const txReceipt = await getTransactionReceipt(txHash)
    if (!txReceipt) return null

    const fromAddress = txReceipt.from?.toLowerCase()
    const timestamp = await getBlockTimestamp(log.blockNumber)

    // Check if user is involved
    if (fromAddress !== walletAddress.toLowerCase()) return null

    // Parse based on event type
    let activityType = 'marketplace_interaction'
    let nftName = 'NFT'
    let nftImageUrl = null
    let collectionAddress = null
    let tokenId = null

    // Try to extract collection and token ID from topics
    if (topics.length >= 3) {
      collectionAddress = '0x' + topics[1]?.slice(-40)
      tokenId = parseInt(topics[2], 16)
    }

    // Fetch NFT metadata if available
    if (collectionAddress && tokenId !== null) {
      const { data: nftData } = await supabase
        .from('nft_metadata')
        .select('name, image_url')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', tokenId)
        .single()

      if (nftData) {
        nftName = nftData.name || `NFT #${tokenId}`
        nftImageUrl = nftData.image_url
      }
    }

    // Determine activity type based on method signature
    const txData = await getTransactionData(txHash)
    if (txData?.input) {
      const methodSig = txData.input.slice(0, 10)
      
      if (methodSig === '0x095ea7b3') activityType = 'nft_approval'
      else if (methodSig === '0xa22cb465') activityType = 'approval_for_all'
      else if (methodSig.includes('list')) activityType = 'nft_listed'
      else if (methodSig.includes('buy')) activityType = 'nft_purchased'
      else if (methodSig.includes('auction')) activityType = 'auction_created'
      else if (methodSig.includes('bid')) activityType = 'bid_placed'
    }

    return {
      user_id: userId,
      activity_type: activityType,
      from_address: fromAddress,
      to_address: MARKETPLACE_ADDRESS.toLowerCase(),
      transaction_hash: txHash,
      nft_name: nftName,
      nft_image_url: nftImageUrl,
      collection_address: collectionAddress?.toLowerCase(),
      created_at: new Date(timestamp * 1000).toISOString(),
    }

  } catch (error) {
    console.error('Error parsing marketplace log:', error)
    return null
  }
}

async function parseFactoryLog(log: any, walletAddress: string, supabase: any, userId: string) {
  try {
    const topics = log.topics
    if (!topics || topics.length === 0) return null

    const txHash = log.transactionHash
    const txReceipt = await getTransactionReceipt(txHash)
    if (!txReceipt) return null

    const fromAddress = txReceipt.from?.toLowerCase()
    const timestamp = await getBlockTimestamp(log.blockNumber)

    // Check if user is involved
    if (fromAddress !== walletAddress.toLowerCase()) return null

    // Factory events are usually collection deployments
    let collectionName = 'New Collection'
    
    // Try to get collection info from contract
    if (topics.length >= 2) {
      const newCollectionAddress = '0x' + topics[1]?.slice(-40)
      
      // Check if collection is in our database
      const { data: contractData } = await supabase
        .from('user_contracts')
        .select('contract_name')
        .eq('contract_address', newCollectionAddress?.toLowerCase())
        .single()
      
      if (contractData) {
        collectionName = contractData.contract_name
      }
    }

    return {
      user_id: userId,
      activity_type: 'collection_deployed',
      from_address: fromAddress,
      to_address: FACTORY_ADDRESS.toLowerCase(),
      transaction_hash: txHash,
      nft_name: collectionName,
      created_at: new Date(timestamp * 1000).toISOString(),
    }

  } catch (error) {
    console.error('Error parsing factory log:', error)
    return null
  }
}

async function getTransactionReceipt(txHash: string) {
  try {
    const response = await fetch(GRAVITY_RPC, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'eth_getTransactionReceipt',
        params: [txHash]
      })
    })
    const data = await response.json()
    return data.result
  } catch (error) {
    console.error('Error fetching transaction receipt:', error)
    return null
  }
}

async function getTransactionData(txHash: string) {
  try {
    const response = await fetch(GRAVITY_RPC, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'eth_getTransactionByHash',
        params: [txHash]
      })
    })
    const data = await response.json()
    return data.result
  } catch (error) {
    console.error('Error fetching transaction data:', error)
    return null
  }
}

async function getBlockTimestamp(blockNumber: string) {
  try {
    const response = await fetch(GRAVITY_RPC, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'eth_getBlockByNumber',
        params: [blockNumber, false]
      })
    })
    const data = await response.json()
    return parseInt(data.result?.timestamp || '0', 16)
  } catch (error) {
    console.error('Error fetching block timestamp:', error)
    return Math.floor(Date.now() / 1000)
  }
}
