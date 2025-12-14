import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const { walletAddress } = await req.json()
    
    if (!walletAddress) {
      return new Response(
        JSON.stringify({ error: 'Wallet address is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    console.log(`Fetching .g domain for wallet: ${walletAddress}`)

    // Fetch from Space ID API
    const GRAVITY_CHAIN_ID = 1625
    const response = await fetch(
      `https://nameapi.space.id/getName?chainid=${GRAVITY_CHAIN_ID}&address=${walletAddress}`
    )

    if (!response.ok) {
      throw new Error(`Space ID API error: ${response.statusText}`)
    }

    const data = await response.json()
    
    // Check if domain exists
    if (data.code === 0 && data.data?.name && data.data.name.endsWith('.g')) {
      const domainName = data.data.name
      console.log(`Found .g domain: ${domainName}`)

      // Update user's display name in database
      const supabaseClient = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      )

      const { error: updateError } = await supabaseClient
        .from('users')
        .update({ 
          display_name: domainName,
          has_g_domain: true,
          updated_at: new Date().toISOString()
        })
        .eq('wallet_address', walletAddress)

      if (updateError) {
        console.error('Error updating user display name:', updateError)
      } else {
        console.log(`Updated display name to: ${domainName}`)
      }

      return new Response(
        JSON.stringify({ 
          success: true, 
          domainName,
          message: 'Display name updated successfully'
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    } else {
      console.log('No .g domain found')
      return new Response(
        JSON.stringify({ 
          success: false, 
          message: 'No .g domain found for this wallet'
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
  } catch (error: unknown) {
    console.error('Error in fetch-g-domain function:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})