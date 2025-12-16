import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const DISCORD_BOT_URL = 'https://lumio-bot-production.up.railway.app/api/lp-claims/claim';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    );

    const { walletAddress, tierName } = await req.json();

    if (!walletAddress || !tierName) {
      throw new Error('Missing walletAddress or tierName');
    }

    console.log(`[Badge Claim] Processing: ${walletAddress} - ${tierName}`);

    // 1. Get user data
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('id, wallet_address, discord_user_id')
      .ilike('wallet_address', walletAddress)
      .single();

    if (userError || !userData) {
      throw new Error('User not found');
    }

    if (!userData.discord_user_id) {
      throw new Error('Discord account not linked');
    }

    // 2. Check if user can claim
    const { data: checkResult, error: checkError } = await supabase
      .rpc('can_claim_badge_bonus', {
        p_wallet_address: walletAddress,
        p_tier_name: tierName
      });

    if (checkError) throw checkError;

    const claimStatus = checkResult[0];
    if (!claimStatus.can_claim) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Cooldown active',
          nextAvailableAt: claimStatus.next_available_at,
          secondsRemaining: claimStatus.seconds_remaining
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 3. Record cooldown in Supabase
    const { data: recordResult, error: recordError } = await supabase
      .rpc('record_badge_claim', {
        p_wallet_address: walletAddress,
        p_tier_name: tierName
      });

    if (recordError) throw recordError;

    if (!recordResult[0]?.success) {
      throw new Error(recordResult[0]?.message || 'Failed to record claim');
    }

    console.log(`[Badge Claim] Cooldown recorded, calling Discord bot...`);

    // 4. Call Discord bot to award LP
    const discordResponse = await fetch(DISCORD_BOT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userId: userData.discord_user_id,
        source: `badge_${tierName.toLowerCase()}`,
        amount: claimStatus.lp_amount,
      }),
    });

    if (!discordResponse.ok) {
      const errorText = await discordResponse.text();
      console.error('[Badge Claim] Discord bot error:', errorText);
      throw new Error(`Discord bot failed: ${errorText}`);
    }

    const discordResult = await discordResponse.json();
    console.log('[Badge Claim] Discord bot response:', discordResult);

    // 5. Record activity
    await supabase.from('activities').insert({
      user_address: walletAddress.toLowerCase(),
      activity_type: 'lp_claim',
      description: `Claimed ${claimStatus.lp_amount} LP (${tierName} badge bonus)`,
      metadata: {
        source: `badge_${tierName.toLowerCase()}`,
        tier: tierName,
        amount: claimStatus.lp_amount,
      },
    });

    return new Response(
      JSON.stringify({
        success: true,
        pointsAwarded: claimStatus.lp_amount,
        message: `Successfully claimed ${claimStatus.lp_amount} LP!`,
        nextAvailableAt: recordResult[0].next_available_at,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );

  } catch (error) {
    console.error('[Badge Claim] Error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    );
  }
});
