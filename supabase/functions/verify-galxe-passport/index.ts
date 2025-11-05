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
    const ETHERSCAN_API_KEY = Deno.env.get('ETHERSCAN_API_KEY');
    const BNB_CHAIN_ID = 56;

    if (!ETHERSCAN_API_KEY) {
      console.error('ETHERSCAN_API_KEY environment variable not set');
      return new Response(
        JSON.stringify({ error: 'API configuration error' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Verifying Galxe Passport for wallet:', walletAddress);
    console.log('Checking BNB Chain (56) contract:', GALXE_CONTRACT);

    // Simple check: Get NFT transactions for this ERC721 contract on BNB Chain
    const txUrl = `https://api.etherscan.io/v2/api?chainid=${BNB_CHAIN_ID}&module=account&action=tokennfttx&address=${walletAddress}&contractaddress=${GALXE_CONTRACT}&page=1&offset=100&sort=asc&apikey=${ETHERSCAN_API_KEY}`;
    
    console.log('Querying Etherscan v2 API for NFT transactions...');
    const txResponse = await fetch(txUrl);
    const txData = await txResponse.json();
    console.log('Etherscan v2 response status:', txData.status, 'message:', txData.message);

    let hasPassport = false;
    
    if (txData.status === "1" && txData.result && Array.isArray(txData.result) && txData.result.length > 0) {
      // Track which token IDs the wallet currently owns
      const ownedTokens = new Set<string>();
      
      // Process all transfers chronologically to track current ownership
      for (const tx of txData.result) {
        const tokenId = tx.tokenID;
        
        if (tx.to?.toLowerCase() === walletAddress.toLowerCase()) {
          // Wallet received this token
          ownedTokens.add(tokenId);
          console.log(`✓ Received token ${tokenId} in tx ${tx.hash}`);
        } else if (tx.from?.toLowerCase() === walletAddress.toLowerCase()) {
          // Wallet sent this token away
          ownedTokens.delete(tokenId);
          console.log(`✗ Sent away token ${tokenId} in tx ${tx.hash}`);
        }
      }
      
      hasPassport = ownedTokens.size > 0;
      console.log(`Final result: ${ownedTokens.size} Galxe Passport token(s) owned`);
      if (ownedTokens.size > 0) {
        console.log('Owned token IDs:', Array.from(ownedTokens).join(', '));
      }
    } else {
      console.log('No NFT transactions found or API error:', txData.message || txData.result);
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