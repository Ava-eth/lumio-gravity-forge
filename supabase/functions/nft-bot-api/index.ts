import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    )

    const url = new URL(req.url)
    const endpoint = url.pathname.split('/').pop()
    
    // Get contracts endpoint
    if (endpoint === 'contracts') {
      const { data: contracts, error } = await supabaseClient
        .from('user_contracts')
        .select(`
          id,
          contract_address,
          contract_name,
          contract_symbol,
          max_supply,
          mint_price,
          total_minted,
          deployed_at,
          is_verified,
          user_id,
          users (
            wallet_address,
            display_name,
            is_verified_creator
          )
        `)
        .eq('is_verified', true)
        .order('deployed_at', { ascending: false })

      if (error) throw error

      return new Response(
        JSON.stringify({ 
          success: true,
          data: contracts,
          count: contracts?.length || 0
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Get specific contract details
    if (endpoint === 'contract') {
      const contractAddress = url.searchParams.get('address')
      if (!contractAddress) {
        throw new Error('Contract address is required')
      }

      const { data: contract, error } = await supabaseClient
        .from('user_contracts')
        .select(`
          *,
          users (
            wallet_address,
            display_name,
            avatar_url,
            is_verified_creator
          )
        `)
        .eq('contract_address', contractAddress)
        .single()

      if (error) throw error

      // Get NFTs for this contract
      const { data: nfts, error: nftsError } = await supabaseClient
        .from('nfts')
        .select('id, name, image_url, token_id, is_minted')
        .eq('contract_address', contractAddress)
        .eq('is_minted', true)
        .order('token_id', { ascending: false })

      if (nftsError) console.error('NFTs error:', nftsError)

      return new Response(
        JSON.stringify({ 
          success: true,
          data: {
            ...contract,
            nfts: nfts || []
          }
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Get live collections
    if (endpoint === 'live-collections') {
      const { data: collections, error } = await supabaseClient
        .from('collections')
        .select(`
          id,
          name,
          description,
          featured_image,
          banner_image,
          mint_start_date,
          mint_end_date,
          is_live_minting,
          creator_id,
          users (
            wallet_address,
            display_name,
            is_verified_creator
          )
        `)
        .eq('is_live_minting', true)
        .lte('mint_start_date', new Date().toISOString())
        .gte('mint_end_date', new Date().toISOString())
        .order('mint_start_date', { ascending: false })

      if (error) throw error

      return new Response(
        JSON.stringify({ 
          success: true,
          data: collections,
          count: collections?.length || 0
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Get NFT stats
    if (endpoint === 'stats') {
      const contractAddress = url.searchParams.get('address')
      
      let query = supabaseClient
        .from('nfts')
        .select('id', { count: 'exact', head: true })
        .eq('is_minted', true)

      if (contractAddress) {
        query = query.eq('contract_address', contractAddress)
      }

      const { count, error } = await query

      if (error) throw error

      const { count: contractCount } = await supabaseClient
        .from('user_contracts')
        .select('id', { count: 'exact', head: true })

      return new Response(
        JSON.stringify({ 
          success: true,
          data: {
            total_nfts_minted: count || 0,
            total_contracts: contractCount || 0
          }
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    return new Response(
      JSON.stringify({ 
        error: 'Invalid endpoint. Available: /contracts, /contract?address=, /live-collections, /stats' 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400
      }
    )

  } catch (error: unknown) {
    console.error('Error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ 
        success: false,
        error: errorMessage 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500
      }
    )
  }
})