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

    // Galxe Passport contract on BNB Chain (Chain ID 56)
    const GALXE_CONTRACT = '0xE84050261CB0A35982Ea0f6F3D9DFF4b8ED3C012';
    const BNB_RPC = 'https://bsc-dataseed.binance.org/';

    console.log('Verifying Galxe Passport for wallet:', walletAddress);
    console.log('Checking BNB Chain contract:', GALXE_CONTRACT);

    // Query the blockchain directly using RPC to check ERC721 balanceOf
    const balanceOfData = {
      jsonrpc: '2.0',
      id: 1,
      method: 'eth_call',
      params: [
        {
          to: GALXE_CONTRACT,
          data: `0x70a08231000000000000000000000000${walletAddress.slice(2)}` // balanceOf(address)
        },
        'latest'
      ]
    };

    console.log('Querying BNB Chain RPC for NFT balance...');
    const rpcResponse = await fetch(BNB_RPC, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(balanceOfData)
    });
    
    const rpcData = await rpcResponse.json();
    console.log('RPC response:', JSON.stringify(rpcData));

    let hasPassport = false;
    
    if (rpcData.result) {
      // Convert hex result to number
      const balance = parseInt(rpcData.result, 16);
      console.log(`Wallet balance of Galxe Passports: ${balance}`);
      hasPassport = balance > 0;
    } else {
      console.log('Error querying RPC:', rpcData.error);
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

  } catch (error: unknown) {
    console.error('Verification error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});