import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );

    // Get the Discord user data from Supabase Auth
    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');
    
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token);
    
    if (userError || !user) {
      throw new Error('User not authenticated');
    }

    // Get Discord identity from user metadata
    const discordIdentity = user.identities?.find(
      identity => identity.provider === 'discord'
    );

    if (!discordIdentity) {
      throw new Error('Discord identity not found');
    }

    const discordData = discordIdentity.identity_data;
    const discordId = discordData?.id;
    const discordUsername = discordData?.username;
    const discriminator = discordData?.discriminator;
    
    // Format Discord username
    const formattedUsername = discriminator && discriminator !== '0' 
      ? `${discordUsername}#${discriminator}`
      : discordUsername;

    // Get wallet address from user app_metadata or custom claims
    const walletAddress = user.user_metadata?.wallet_address;

    if (!walletAddress) {
      throw new Error('Wallet address not found in user metadata');
    }

    // Update the users table with Discord info
    const { error: updateError } = await supabaseClient
      .from('users')
      .update({
        discord_id: discordId,
        discord_username: formattedUsername,
        updated_at: new Date().toISOString()
      })
      .eq('wallet_address', walletAddress);

    if (updateError) {
      console.error('Error updating user:', updateError);
      throw updateError;
    }

    console.log(`Discord linked successfully for wallet ${walletAddress}: ${formattedUsername}`);

    return new Response(
      JSON.stringify({
        success: true,
        discord_username: formattedUsername,
        discord_id: discordId
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('Discord OAuth callback error:', error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});
