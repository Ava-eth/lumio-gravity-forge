import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const { walletAddress } = await req.json()

    if (!walletAddress) {
      return new Response(
        JSON.stringify({ error: 'Wallet address is required' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    // Galxe API endpoint for passport verification
    const galxeApiUrl = 'https://graphigo.prd.galaxy.eco/query'
    
    // GraphQL query to check Galxe passport
    const query = `
      query GetPassport($address: String!) {
        passport(address: $address) {
          id
          status
          points
          lastUpdated
        }
      }
    `

    const response = await fetch(galxeApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query,
        variables: { address: walletAddress }
      })
    })

    const galxeData = await response.json()
    
    let isVerified = false
    let passportId = null

    if (galxeData.data?.passport) {
      const passport = galxeData.data.passport
      isVerified = passport.status === 'ACTIVE' && passport.points > 0
      passportId = passport.id
    }

    // Update user's Galxe verification status
    const { error: updateError } = await supabase
      .from('users')
      .update({
        galxe_passport_verified: isVerified,
        galxe_passport_id: passportId,
        updated_at: new Date().toISOString()
      })
      .eq('wallet_address', walletAddress)

    if (updateError) {
      console.error('Error updating user:', updateError)
      return new Response(
        JSON.stringify({ error: 'Failed to update verification status' }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    return new Response(
      JSON.stringify({
        verified: isVerified,
        passportId,
        message: isVerified ? 'Galxe passport verified successfully' : 'Galxe passport not found or inactive'
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )

  } catch (error) {
    console.error('Error verifying Galxe passport:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})