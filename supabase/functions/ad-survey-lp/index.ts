// Edge function: ad-survey-lp
// Anti-gaming guarded LP rewards for the "Complete Surveys & Earn LP" ad unit.
// deno-lint-ignore-file no-explicit-any
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const LP_AWARD_URL =
  "https://lumio-bot-production.up.railway.app/api/lp/award";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

interface Config {
  lp_amount: number;
  dwell_seconds: number;
  cooldown_hours: number;
  session_ttl_minutes: number;
  enabled: boolean;
}

async function getConfig(): Promise<Config> {
  const { data } = await supabase
    .from("ad_survey_config")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  return (data ?? {
    lp_amount: 15,
    dwell_seconds: 30,
    cooldown_hours: 5,
    session_ttl_minutes: 10,
    enabled: true,
  }) as Config;
}

async function getLastClaim(wallet: string) {
  const { data } = await supabase
    .from("ad_survey_sessions")
    .select("claimed_at")
    .eq("wallet_address", wallet)
    .not("claimed_at", "is", null)
    .order("claimed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data?.claimed_at as string | null;
}

function nextClaimAt(lastClaim: string | null, cooldownHours: number) {
  if (!lastClaim) return null;
  return new Date(
    new Date(lastClaim).getTime() + cooldownHours * 3600 * 1000,
  ).toISOString();
}

async function hashIp(ip: string) {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(ip),
  );
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizeWallet(w: unknown): string | null {
  if (typeof w !== "string") return null;
  const v = w.trim().toLowerCase();
  if (!/^0x[a-f0-9]{40}$/.test(v)) return null;
  return v;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const config = await getConfig();
    const url = new URL(req.url);

    // --- GET: status ---
    if (req.method === "GET") {
      const wallet = normalizeWallet(url.searchParams.get("wallet"));
      if (!wallet) {
        return jsonResponse({
          success: true,
          config,
          can_claim: false,
          next_claim_at: null,
          last_claim_at: null,
        });
      }
      const last = await getLastClaim(wallet);
      const next = nextClaimAt(last, config.cooldown_hours);
      const can_claim =
        config.enabled && (!next || new Date(next).getTime() <= Date.now());
      return jsonResponse({
        success: true,
        config,
        can_claim,
        next_claim_at: next,
        last_claim_at: last,
      });
    }

    // --- POST: actions ---
    const body = (await req.json().catch(() => ({}))) as any;
    const action = body?.action as string | undefined;
    const wallet = normalizeWallet(body?.wallet);
    if (!wallet) return jsonResponse({ error: "Invalid wallet" }, 400);
    if (!config.enabled) {
      return jsonResponse({ error: "Surveys are currently disabled" }, 503);
    }

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "0.0.0.0";
    const ipHash = await hashIp(ip);
    const ua = req.headers.get("user-agent")?.slice(0, 200) ?? null;

    if (action === "start") {
      // Cooldown check
      const last = await getLastClaim(wallet);
      const next = nextClaimAt(last, config.cooldown_hours);
      if (next && new Date(next).getTime() > Date.now()) {
        return jsonResponse(
          { error: "Cooldown active", next_claim_at: next },
          429,
        );
      }

      // Kill any older unclaimed sessions for this wallet (one open at a time)
      await supabase
        .from("ad_survey_sessions")
        .delete()
        .eq("wallet_address", wallet)
        .is("claimed_at", null);

      const { data, error } = await supabase
        .from("ad_survey_sessions")
        .insert({ wallet_address: wallet, ip_hash: ipHash, user_agent: ua })
        .select("id, started_at")
        .single();
      if (error || !data) {
        return jsonResponse({ error: error?.message ?? "Insert failed" }, 500);
      }
      return jsonResponse({
        success: true,
        session_id: data.id,
        started_at: data.started_at,
        dwell_seconds: config.dwell_seconds,
        session_ttl_minutes: config.session_ttl_minutes,
      });
    }

    const session_id = body?.session_id as string | undefined;
    if (!session_id || !/^[0-9a-f-]{36}$/i.test(session_id)) {
      return jsonResponse({ error: "Invalid session_id" }, 400);
    }

    // Load session
    const { data: session } = await supabase
      .from("ad_survey_sessions")
      .select("*")
      .eq("id", session_id)
      .eq("wallet_address", wallet)
      .maybeSingle();
    if (!session) return jsonResponse({ error: "Session not found" }, 404);

    const startedMs = new Date(session.started_at as string).getTime();
    const ageSec = (Date.now() - startedMs) / 1000;
    if (ageSec > config.session_ttl_minutes * 60) {
      return jsonResponse({ error: "Session expired" }, 410);
    }
    if (session.ip_hash && session.ip_hash !== ipHash) {
      return jsonResponse({ error: "IP mismatch" }, 403);
    }

    if (action === "mark-clicked") {
      if (session.clicked_at) {
        return jsonResponse({ success: true, already: true });
      }
      // Click must come after a brief load delay (avoid auto-click bots)
      if (ageSec < 3) {
        return jsonResponse({ error: "Clicked too fast" }, 400);
      }
      await supabase
        .from("ad_survey_sessions")
        .update({ clicked_at: new Date().toISOString() })
        .eq("id", session_id);
      return jsonResponse({ success: true });
    }

    if (action === "claim") {
      if (session.claimed_at) {
        return jsonResponse({ error: "Already claimed" }, 409);
      }
      if (!session.clicked_at) {
        return jsonResponse({ error: "Ad was not clicked" }, 400);
      }
      if (ageSec < config.dwell_seconds) {
        return jsonResponse(
          {
            error: `Need ${config.dwell_seconds}s dwell, only ${Math.floor(
              ageSec,
            )}s`,
          },
          400,
        );
      }
      // Re-check cooldown (race protection)
      const last = await getLastClaim(wallet);
      const next = nextClaimAt(last, config.cooldown_hours);
      if (next && new Date(next).getTime() > Date.now()) {
        return jsonResponse(
          { error: "Cooldown active", next_claim_at: next },
          429,
        );
      }

      // Award via Railway LP API (idempotent via claim_id)
      const claim_id = `ad-survey-${session_id}`;
      let awarded = false;
      try {
        const resp = await fetch(LP_AWARD_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            wallet_address: wallet,
            amount: config.lp_amount,
            reward_type: "ad_survey",
            reward_card_id: "ad-survey-lumio-survey",
            reward_card_title: "Lumio Survey — Complete & Earn LP",
            claim_id,
          }),
        });
        const j = await resp.json().catch(() => ({}));
        awarded = resp.ok && (j?.success !== false);
        if (!awarded) {
          return jsonResponse(
            { error: j?.message ?? j?.error ?? "Award failed" },
            502,
          );
        }
      } catch (e) {
        return jsonResponse({ error: `Award failed: ${String(e)}` }, 502);
      }

      await supabase
        .from("ad_survey_sessions")
        .update({
          claimed_at: new Date().toISOString(),
          lp_awarded: config.lp_amount,
        })
        .eq("id", session_id);

      const newNext = new Date(
        Date.now() + config.cooldown_hours * 3600 * 1000,
      ).toISOString();
      return jsonResponse({
        success: true,
        lp_awarded: config.lp_amount,
        next_claim_at: newNext,
      });
    }

    return jsonResponse({ error: "Unknown action" }, 400);
  } catch (e) {
    return jsonResponse({ error: String(e) }, 500);
  }
});
