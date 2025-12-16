import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const LP_CLAIMS_API_BASE = 'https://lumio-bot-production.up.railway.app';
const LUMIO_GUILD_ID = '1419996272906993787';

interface BadgeLPClaimRequest {
  wallet_address: string;
  discord_id: string;
  tier_name: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { wallet_address, discord_id, tier_name }: BadgeLPClaimRequest = await req.json();

    console.log(`[Badge LP Claim] Processing claim for wallet: ${wallet_address}, tier: ${tier_name}`);

    if (!wallet_address || !discord_id || !tier_name) {
      return new Response(
        JSON.stringify({ success: false, message: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify user has the badge tier by checking NFT ownership
    const { data: badgeData, error: badgeError } = await supabase.rpc(
      'calculate_user_badge_tier',
      { wallet_address }
    );

    if (badgeError) {
      console.error('[Badge LP Claim] Error checking badge tier:', badgeError);
      return new Response(
        JSON.stringify({ success: false, message: 'Failed to verify badge tier' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userTier = badgeData?.[0];
    if (!userTier || userTier.tier_name === 'None') {
      return new Response(
        JSON.stringify({ success: false, message: 'No badge tier found for this wallet' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if requested tier matches user's tier
    const tierLevels: Record<string, number> = { 'Bronze': 1, 'Silver': 2, 'Gold': 3, 'Platinum': 4 };
    if (tierLevels[tier_name] > userTier.tier_level) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          message: `You have ${userTier.tier_name} badge but tried to claim ${tier_name} bonus` 
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if badge LP claim system is enabled
    const { data: systemData, error: systemError } = await supabase
      .from('badge_lp_claim_systems')
      .select('*')
      .eq('tier_name', tier_name)
      .eq('enabled', true)
      .single();

    if (systemError || !systemData) {
      console.error('[Badge LP Claim] System not found or disabled:', systemError);
      return new Response(
        JSON.stringify({ success: false, message: 'Badge LP claim system not found or disabled' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check cooldown
    const { data: cooldownData } = await supabase
      .from('badge_lp_claim_cooldowns')
      .select('*')
      .eq('user_address', wallet_address.toLowerCase())
      .eq('tier_name', tier_name)
      .single();

    if (cooldownData && new Date(cooldownData.next_claim_at) > new Date()) {
      const timeRemaining = new Date(cooldownData.next_claim_at).getTime() - Date.now();
      return new Response(
        JSON.stringify({ 
          success: false, 
          message: 'Cooldown active',
          cooldown: {
            active: true,
            time_remaining_ms: timeRemaining,
            next_claim_at: cooldownData.next_claim_at
          }
        }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Award LP via external Discord API
    console.log(`[Badge LP Claim] Awarding ${systemData.points_amount} LP to Discord user: ${discord_id}`);
    
    const awardResponse = await fetch(`${LP_CLAIMS_API_BASE}/api/lp/award`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'X-Guild-Id': LUMIO_GUILD_ID,
      },
      body: JSON.stringify({
        user_id: discord_id,
        guild_id: LUMIO_GUILD_ID,
        points: systemData.points_amount,
        source: `badge_bonus_${tier_name.toLowerCase()}`,
        reason: `${tier_name} badge holder bonus LP claim`,
      }),
    });

    const awardResult = await awardResponse.json();
    console.log('[Badge LP Claim] External API response:', awardResult);

    if (!awardResponse.ok) {
      // If external API doesn't have award endpoint, log locally for manual sync
      console.warn('[Badge LP Claim] External award failed, recording locally');
    }

    // Calculate next claim time
    const now = new Date();
    let nextClaimAt: Date;
    if (systemData.interval_type === 'hours') {
      nextClaimAt = new Date(now.getTime() + systemData.interval_value * 60 * 60 * 1000);
    } else {
      nextClaimAt = new Date(now.getTime() + systemData.interval_value * 24 * 60 * 60 * 1000);
    }

    // Update cooldown
    const { error: cooldownError } = await supabase
      .from('badge_lp_claim_cooldowns')
      .upsert({
        user_address: wallet_address.toLowerCase(),
        tier_name,
        last_claim_at: now.toISOString(),
        next_claim_at: nextClaimAt.toISOString(),
        updated_at: now.toISOString(),
      }, {
        onConflict: 'user_address,tier_name'
      });

    if (cooldownError) {
      console.error('[Badge LP Claim] Error updating cooldown:', cooldownError);
    }

    // Record activity
    const { data: userData } = await supabase
      .from('users')
      .select('id')
      .eq('wallet_address', wallet_address.toLowerCase())
      .single();

    if (userData) {
      await supabase.from('activities').insert({
        user_id: userData.id,
        activity_type: 'lp_claim',
        title: `${tier_name} Badge Bonus Claimed`,
        message: `Claimed ${systemData.points_amount} LP from ${tier_name} badge bonus`,
        data_source: 'badge_system',
      });
    }

    console.log(`[Badge LP Claim] Success! Awarded ${systemData.points_amount} LP`);

    return new Response(
      JSON.stringify({
        success: true,
        points_awarded: systemData.points_amount,
        message: `Successfully claimed ${systemData.points_amount} ${tier_name} bonus LP!`,
        next_claim_at: nextClaimAt.toISOString(),
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[Badge LP Claim] Error:', error);
    return new Response(
      JSON.stringify({ success: false, message: error.message || 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
