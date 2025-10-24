import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { walletAddress } = await req.json();

    if (!walletAddress) {
      return new Response(
        JSON.stringify({ error: 'Wallet address is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const GALXE_CONTRACT = Deno.env.get('GALXE_PASSPORT_CONTRACT');
    const ETHERSCAN_API_KEY = Deno.env.get('ETHERSCAN_API_KEY');
    const BNB_CHAIN_ID = 56;

    console.log('Verifying Galxe Passport for wallet:', walletAddress);

    // Check if user owns Galxe Passport NFT on BNB Chain
    const response = await fetch(
      `https://api.etherscan.io/v2/api?chainid=${BNB_CHAIN_ID}&module=account&action=tokennfttx&address=${walletAddress}&contractaddress=${GALXE_CONTRACT}&page=1&offset=1&sort=desc&apikey=${ETHERSCAN_API_KEY}`
    );

    const data = await response.json();
    console.log('Etherscan API response:', data);

    let hasPassport = false;
    if (data.status === "1" && data.result && data.result.length > 0) {
      const latestTx = data.result[0];
      hasPassport = latestTx.to?.toLowerCase() === walletAddress.toLowerCase();
    }

    // Update user in Supabase
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('wallet_address', walletAddress)
      .single();

    if (userError || !userData) {
      console.error('User not found:', userError);
      return new Response(
        JSON.stringify({ error: 'User not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check actual deployed collections count
    const { data: contractsData, error: contractsError } = await supabase
      .from('user_contracts')
      .select('id', { count: 'exact' })
      .eq('user_id', userData.id);

    const collectionsDeployed = contractsData?.length || 0;
    console.log('Collections deployed count:', collectionsDeployed);

    // Update Galxe passport verification status AND collections_deployed
    const { error: updateError } = await supabase
      .from('users')
      .update({ 
        galxe_passport_verified: hasPassport,
        galxe_passport_id: hasPassport ? GALXE_CONTRACT : null,
        collections_deployed: collectionsDeployed
      })
      .eq('wallet_address', walletAddress);

    if (updateError) {
      console.error('Error updating user:', updateError);
      return new Response(
        JSON.stringify({ error: 'Failed to update verification status' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Verification complete. Has passport:', hasPassport);

    return new Response(
      JSON.stringify({ 
        verified: hasPassport,
        message: hasPassport ? 'Galxe Passport verified successfully' : 'No Galxe Passport found'
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Verification error:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});