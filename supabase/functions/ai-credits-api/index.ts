/**
 * AI Credits API — Public endpoints for AI credit & LUMI balance data.
 *
 * Endpoints (via ?action= query param):
 *
 *   GET  /ai-credits-api?action=balance&wallet=0x...
 *        → { wallet, lumi_balance, daily_credits, agent_unlocked, level }
 *
 *   GET  /ai-credits-api?action=config
 *        → { base_daily_credits, agent_cost, agent_lumi_threshold, formula }
 *
 *   GET  /ai-credits-api?action=top-earners&limit=20
 *        → { users: [...] }
 *
 * All endpoints are public (no JWT required).
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

const BASE_DAILY_CREDITS = 5;
const AGENT_CREDIT_COST = 1.5;
const AGENT_LUMI_THRESHOLD = 5;

function getDailyCredits(lumiBalance: number): number {
  return BASE_DAILY_CREDITS + (lumiBalance > 0 ? Math.floor(lumiBalance / 2) : 0);
}

function getUserLevel(lumiBalance: number, totalPrompts: number) {
  if (lumiBalance >= 500 && totalPrompts >= 500) return { level: 5, title: "Luminary" };
  if (lumiBalance >= 200 && totalPrompts >= 200) return { level: 4, title: "Expert" };
  if (lumiBalance >= 50 && totalPrompts >= 50) return { level: 3, title: "Enthusiast" };
  if (lumiBalance >= 10 && totalPrompts >= 10) return { level: 2, title: "Explorer" };
  if (totalPrompts >= 1) return { level: 1, title: "Newcomer" };
  return { level: 0, title: "Inactive" };
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function err(message: string, status = 400) {
  return json({ error: message }, status);
}

function normalizeAddress(addr: string | null | undefined): string | null {
  if (!addr || typeof addr !== "string") return null;
  const trimmed = addr.trim().toLowerCase();
  if (!/^0x[a-f0-9]{40}$/.test(trimmed)) return null;
  return trimmed;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get("action");
    const wallet = url.searchParams.get("wallet");

    if (!action) {
      return json({
        service: "Lumio AI Credits API",
        version: "1.0.0",
        endpoints: {
          balance: "GET ?action=balance&wallet=0x... — User credit/LUMI info",
          config: "GET ?action=config — Platform credit configuration",
          "top-earners": "GET ?action=top-earners&limit=20 — Top LUMI holders",
        },
      });
    }

    // ─── ACTION: balance ──────────────────────────────────────────────
    if (action === "balance") {
      const addr = normalizeAddress(wallet);
      if (!addr) return err("Invalid or missing wallet address");

      const { data } = await supabase
        .from("ai_user_stats")
        .select("wallet_address, lumi_balance, total_prompts, referral_count, referral_lumi, is_blacklisted, last_active, created_at")
        .eq("wallet_address", addr)
        .maybeSingle();

      if (!data) {
        return json({
          wallet: addr,
          lumi_balance: 0,
          total_prompts: 0,
          daily_credits: BASE_DAILY_CREDITS,
          agent_unlocked: false,
          agent_cost: AGENT_CREDIT_COST,
          level: getUserLevel(0, 0),
          referral_count: 0,
          referral_lumi: 0,
          is_blacklisted: false,
          last_active: null,
          created_at: null,
        });
      }

      const lumi = Number(data.lumi_balance);
      return json({
        wallet: data.wallet_address,
        lumi_balance: lumi,
        total_prompts: data.total_prompts,
        daily_credits: getDailyCredits(lumi),
        agent_unlocked: lumi >= AGENT_LUMI_THRESHOLD,
        agent_cost: AGENT_CREDIT_COST,
        level: getUserLevel(lumi, data.total_prompts),
        referral_count: data.referral_count,
        referral_lumi: Number(data.referral_lumi),
        is_blacklisted: data.is_blacklisted,
        last_active: data.last_active,
        created_at: data.created_at,
      });
    }

    // ─── ACTION: config ───────────────────────────────────────────────
    if (action === "config") {
      return json({
        base_daily_credits: BASE_DAILY_CREDITS,
        agent_credit_cost: AGENT_CREDIT_COST,
        agent_lumi_threshold: AGENT_LUMI_THRESHOLD,
        formula: "daily_credits = 5 + floor(lumi_balance / 2)",
        description: "All users get 5 free daily credits. Users with LUMI get bonus credits equal to half their LUMI balance. Agent mode costs 1.5 credits per message and requires 5+ LUMI to unlock.",
      });
    }

    // ─── ACTION: top-earners ──────────────────────────────────────────
    if (action === "top-earners") {
      const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "20", 10)));

      const { data } = await supabase
        .from("ai_user_stats")
        .select("wallet_address, lumi_balance, total_prompts, last_active")
        .eq("is_blacklisted", false)
        .order("lumi_balance", { ascending: false })
        .limit(limit);

      const users = (data || []).map((row: any, i: number) => ({
        rank: i + 1,
        wallet: row.wallet_address,
        lumi_balance: Number(row.lumi_balance),
        daily_credits: getDailyCredits(Number(row.lumi_balance)),
        total_prompts: row.total_prompts,
        level: getUserLevel(Number(row.lumi_balance), row.total_prompts),
        last_active: row.last_active,
      }));

      return json({ users, total: users.length });
    }

    return err(`Unknown action: ${action}`, 404);
  } catch (e) {
    console.error("[ai-credits-api] Error:", e);
    return json({ error: "Internal server error", detail: String(e) }, 500);
  }
});
