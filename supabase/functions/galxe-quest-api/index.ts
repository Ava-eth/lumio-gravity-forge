/**
 * Galxe Quest API — Public endpoints for Galxe quest verification.
 *
 * Reads from the `ai_user_stats` table to expose user-level AI usage data
 * that Galxe can query to verify quest completion.
 *
 * Endpoints (via ?action= query param or JSON body):
 *
 *   GET  /galxe-quest-api?action=check&wallet=0x...
 *        → { eligible: bool }  Has the user tested the AI? (total_prompts > 0)
 *
 *   GET  /galxe-quest-api?action=stats&wallet=0x...
 *        → { wallet, total_prompts, lumi_earned, credits_per_day, first_used, last_active, level }
 *
 *   GET  /galxe-quest-api?action=leaderboard&limit=50
 *        → { leaderboard: [...top users by LUMI] }
 *
 *   POST /galxe-quest-api  body: { action: "batch-check", wallets: ["0x...", ...] }
 *        → { results: { "0x...": true, ... } }
 *
 *   POST /galxe-quest-api  body: { action: "credential", wallet: "0x..." }
 *        → Galxe-compatible credential response: { is_eligible: bool, ... }
 *
 * All endpoints are public (no JWT required) — designed for Galxe webhook calls.
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const DAILY_CREDITS = 5; // base daily credits for users with no LUMI

// ─── User level thresholds based on LUMI balance ────────────────────────────
function getUserLevel(lumiBalance: number, totalPrompts: number): {
  level: number;
  title: string;
} {
  if (lumiBalance >= 500 && totalPrompts >= 500)
    return { level: 5, title: "Luminary" };
  if (lumiBalance >= 200 && totalPrompts >= 200)
    return { level: 4, title: "Expert" };
  if (lumiBalance >= 50 && totalPrompts >= 50)
    return { level: 3, title: "Enthusiast" };
  if (lumiBalance >= 10 && totalPrompts >= 10)
    return { level: 2, title: "Explorer" };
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
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    // Resolve action + params from either query string (GET) or body (POST)
    let action: string | null = null;
    let wallet: string | null = null;
    let wallets: string[] = [];
    let limit = 50;

    const url = new URL(req.url);

    if (req.method === "GET") {
      action = url.searchParams.get("action");
      wallet = url.searchParams.get("wallet");
      limit = Math.min(
        100,
        Math.max(1, parseInt(url.searchParams.get("limit") || "50", 10))
      );
    } else if (req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      action = body.action || null;
      wallet = body.wallet || null;
      wallets = Array.isArray(body.wallets) ? body.wallets : [];
      limit = Math.min(
        100,
        Math.max(1, typeof body.limit === "number" ? body.limit : 50)
      );
    }

    if (!action) {
      return json({
        service: "Lumio AI — Galxe Quest API",
        version: "1.0.0",
        endpoints: {
          check:
            "GET ?action=check&wallet=0x... — Has user tested the AI?",
          stats:
            "GET ?action=stats&wallet=0x... — Full user AI stats",
          leaderboard:
            "GET ?action=leaderboard&limit=50 — Top LUMI earners",
          "batch-check":
            "POST { action: 'batch-check', wallets: ['0x...'] } — Batch eligibility",
          credential:
            "POST { action: 'credential', wallet: '0x...' } — Galxe credential webhook",
        },
      });
    }

    // ─── ACTION: check ──────────────────────────────────────────────────
    if (action === "check") {
      const addr = normalizeAddress(wallet);
      if (!addr) return err("Invalid or missing wallet address");

      const { data } = await supabase
        .from("ai_user_stats")
        .select("total_prompts, is_blacklisted")
        .eq("wallet_address", addr)
        .maybeSingle();

      const eligible =
        !!data && data.total_prompts > 0 && !data.is_blacklisted;

      return json({ wallet: addr, eligible });
    }

    // ─── ACTION: stats ──────────────────────────────────────────────────
    if (action === "stats") {
      const addr = normalizeAddress(wallet);
      if (!addr) return err("Invalid or missing wallet address");

      const { data } = await supabase
        .from("ai_user_stats")
        .select(
          "wallet_address, lumi_balance, total_prompts, referral_count, referral_lumi, is_blacklisted, last_active, created_at"
        )
        .eq("wallet_address", addr)
        .maybeSingle();

      if (!data) {
        return json({
          wallet: addr,
          total_prompts: 0,
          lumi_earned: 0,
          referral_count: 0,
          referral_lumi: 0,
          credits_per_day: DAILY_CREDITS,
          first_used: null,
          last_active: null,
          level: getUserLevel(0, 0),
          has_used_ai: false,
          is_blacklisted: false,
        });
      }

      return json({
        wallet: data.wallet_address,
        total_prompts: data.total_prompts,
        lumi_earned: Number(data.lumi_balance),
        referral_count: data.referral_count,
        referral_lumi: Number(data.referral_lumi),
        credits_per_day: DAILY_CREDITS,
        first_used: data.created_at,
        last_active: data.last_active,
        level: getUserLevel(
          Number(data.lumi_balance),
          data.total_prompts
        ),
        has_used_ai: data.total_prompts > 0,
        is_blacklisted: data.is_blacklisted,
      });
    }

    // ─── ACTION: leaderboard ────────────────────────────────────────────
    if (action === "leaderboard") {
      const { data } = await supabase
        .from("ai_user_stats")
        .select(
          "wallet_address, lumi_balance, total_prompts, last_active"
        )
        .eq("is_blacklisted", false)
        .order("lumi_balance", { ascending: false })
        .limit(limit);

      const leaderboard = (data || []).map((row: any, i: number) => ({
        rank: i + 1,
        wallet: row.wallet_address,
        lumi_earned: Number(row.lumi_balance),
        total_prompts: row.total_prompts,
        last_active: row.last_active,
        level: getUserLevel(
          Number(row.lumi_balance),
          row.total_prompts
        ),
      }));

      return json({ leaderboard, total: leaderboard.length });
    }

    // ─── ACTION: batch-check ────────────────────────────────────────────
    if (action === "batch-check") {
      if (!wallets.length) return err("wallets array is required");
      if (wallets.length > 500)
        return err("Maximum 500 wallets per batch");

      const normalized = wallets
        .map(normalizeAddress)
        .filter(Boolean) as string[];

      if (!normalized.length) return err("No valid wallet addresses");

      const { data } = await supabase
        .from("ai_user_stats")
        .select("wallet_address, total_prompts, is_blacklisted")
        .in("wallet_address", normalized);

      const lookup = new Map(
        (data || []).map((r: any) => [r.wallet_address, r])
      );

      const results: Record<string, boolean> = {};
      for (const addr of normalized) {
        const row = lookup.get(addr);
        results[addr] =
          !!row && row.total_prompts > 0 && !row.is_blacklisted;
      }

      return json({
        results,
        total_checked: normalized.length,
        total_eligible: Object.values(results).filter(Boolean).length,
      });
    }

    // ─── ACTION: credential (Galxe-compatible webhook) ──────────────────
    if (action === "credential") {
      const addr = normalizeAddress(wallet);
      if (!addr) return err("Invalid or missing wallet address");

      const { data } = await supabase
        .from("ai_user_stats")
        .select(
          "total_prompts, lumi_balance, is_blacklisted, last_active"
        )
        .eq("wallet_address", addr)
        .maybeSingle();

      // Galxe expects { is_eligible: boolean } at minimum
      const eligible =
        !!data && data.total_prompts > 0 && !data.is_blacklisted;

      return json({
        is_eligible: eligible,
        address: addr,
        score: data ? Number(data.lumi_balance) : 0,
        total_prompts: data ? data.total_prompts : 0,
        last_active: data?.last_active || null,
      });
    }

    // ─── Unknown action ─────────────────────────────────────────────────
    return err(
      `Unknown action: ${action}. Use check, stats, leaderboard, batch-check, or credential.`,
      404
    );
  } catch (e) {
    console.error("[galxe-quest-api] Error:", e);
    return json(
      { error: "Internal server error", detail: String(e) },
      500
    );
  }
});
