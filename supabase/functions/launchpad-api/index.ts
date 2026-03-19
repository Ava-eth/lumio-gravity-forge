/**
 * Launchpad API — Public endpoints for launchpad project data.
 *
 * Endpoints (via ?action= query param or JSON body):
 *
 *   GET  /launchpad-api?action=projects&status=live&limit=20
 *        → { projects: [...], total }
 *
 *   GET  /launchpad-api?action=project&id=<uuid>
 *        → { project: { ... } }
 *
 *   GET  /launchpad-api?action=contributions&project_id=<uuid>&wallet=0x...
 *        → { contributions: [...] }
 *
 *   GET  /launchpad-api?action=stats
 *        → { total_projects, total_raised, total_participants, live_projects }
 *
 *   GET  /launchpad-api?action=featured
 *        → { projects: [...] }
 *
 * All endpoints are public (no JWT required).
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function err(message: string, status = 400) {
  return json({ error: message }, status);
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
    let action: string | null = null;
    let params: Record<string, string> = {};

    const url = new URL(req.url);

    if (req.method === "GET") {
      action = url.searchParams.get("action");
      for (const [k, v] of url.searchParams.entries()) {
        params[k] = v;
      }
    } else if (req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      action = body.action || null;
      params = body;
    }

    if (!action) {
      return json({
        service: "Lumio Launchpad API",
        version: "1.0.0",
        endpoints: {
          projects: "GET ?action=projects&status=live|upcoming|ended|failed&limit=20 — List projects",
          project: "GET ?action=project&id=<uuid> — Single project details",
          contributions: "GET ?action=contributions&project_id=<uuid>&wallet=0x... — User contributions",
          stats: "GET ?action=stats — Platform-wide statistics",
          featured: "GET ?action=featured — Featured/verified projects",
          check: "GET ?action=check&wallet=0x... — Galxe: Has wallet participated in any presale?",
          credential: "GET ?action=credential&wallet=0x... — Galxe credential webhook response",
        },
      });
    }

    // ─── ACTION: projects ─────────────────────────────────────────────
    if (action === "projects") {
      const status = params.status || null;
      const limit = Math.min(100, Math.max(1, parseInt(params.limit || "20", 10)));
      const offset = Math.max(0, parseInt(params.offset || "0", 10));

      let query = supabase
        .from("launchpad_projects")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (status) {
        query = query.eq("status", status);
      }

      const { data, count, error } = await query;
      if (error) return err(error.message, 500);

      return json({
        projects: data || [],
        total: count || 0,
        limit,
        offset,
      });
    }

    // ─── ACTION: project (single) ─────────────────────────────────────
    if (action === "project") {
      const id = params.id;
      if (!id) return err("Missing project id");

      const { data, error } = await supabase
        .from("launchpad_projects")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (error) return err(error.message, 500);
      if (!data) return err("Project not found", 404);

      // Also fetch contribution count
      const { count } = await supabase
        .from("launchpad_contributions")
        .select("*", { count: "exact", head: true })
        .eq("project_id", id);

      return json({
        project: {
          ...data,
          contribution_count: count || 0,
        },
      });
    }

    // ─── ACTION: contributions ────────────────────────────────────────
    if (action === "contributions") {
      const projectId = params.project_id;
      const wallet = params.wallet?.toLowerCase();

      if (!projectId && !wallet) {
        return err("Provide project_id and/or wallet");
      }

      let query = supabase
        .from("launchpad_contributions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);

      if (projectId) query = query.eq("project_id", projectId);
      if (wallet) query = query.eq("contributor_wallet", wallet);

      const { data, error } = await query;
      if (error) return err(error.message, 500);

      return json({ contributions: data || [] });
    }

    // ─── ACTION: stats ────────────────────────────────────────────────
    if (action === "stats") {
      const [projectsRes, liveRes] = await Promise.all([
        supabase
          .from("launchpad_projects")
          .select("raised_amount, participants_count, status"),
        supabase
          .from("launchpad_projects")
          .select("id", { count: "exact", head: true })
          .eq("status", "live"),
      ]);

      const projects = projectsRes.data || [];
      const totalRaised = projects.reduce((sum, p) => sum + (p.raised_amount || 0), 0);
      const totalParticipants = projects.reduce((sum, p) => sum + (p.participants_count || 0), 0);

      return json({
        total_projects: projects.length,
        total_raised: totalRaised,
        total_participants: totalParticipants,
        live_projects: liveRes.count || 0,
      });
    }

    // ─── ACTION: featured ─────────────────────────────────────────────
    if (action === "featured") {
      const { data, error } = await supabase
        .from("launchpad_projects")
        .select("*")
        .or("is_featured.eq.true,is_verified.eq.true")
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) return err(error.message, 500);

      return json({ projects: data || [] });
    }

    // ─── ACTION: check (Galxe quest — has wallet participated?) ──────
    if (action === "check") {
      const wallet = (params.wallet || "").trim().toLowerCase();
      if (!wallet || !/^0x[a-f0-9]{40}$/.test(wallet)) {
        return json({ count: 0, wallet_address: wallet || "", project_ids: [] });
      }

      let query = supabase
        .from("launchpad_contributions")
        .select("id, amount, project_id, created_at")
        .eq("contributor_wallet", wallet);

      const projectId = (params.project_id || "").trim();
      if (projectId) {
        query = query.eq("project_id", projectId);
      }

      const { data, error } = await query;

      if (error) return json({ count: 0, wallet_address: wallet, project_ids: [] });

      const count = data?.length || 0;
      const projectIds = [...new Set((data || []).map((r: any) => r.project_id))];

      return json({
        count,
        wallet_address: wallet,
        project_ids: projectIds,
      });
    }

    // ─── ACTION: credential (Galxe-compatible credential webhook) ─────
    if (action === "credential") {
      const wallet = (params.wallet || "").trim().toLowerCase();
      if (!wallet || !/^0x[a-f0-9]{40}$/.test(wallet)) {
        return err("Invalid or missing wallet address");
      }

      const { data, error } = await supabase
        .from("launchpad_contributions")
        .select("id, amount, project_id, created_at")
        .eq("contributor_wallet", wallet);

      if (error) return err(error.message, 500);

      const participated = !!data && data.length > 0;
      const totalContributed = (data || []).reduce((s: number, r: any) => s + (r.amount || 0), 0);
      const uniqueProjects = new Set((data || []).map((r: any) => r.project_id)).size;

      return json({
        is_eligible: participated,
        address: wallet,
        score: totalContributed,
        total_contributions: data?.length || 0,
        unique_projects: uniqueProjects,
        first_contribution: data && data.length > 0 ? data[data.length - 1].created_at : null,
        last_contribution: data && data.length > 0 ? data[0].created_at : null,
      });
    }

    return err(`Unknown action: ${action}`, 404);
  } catch (e) {
    console.error("[launchpad-api] Error:", e);
    return json({ error: "Internal server error", detail: String(e) }, 500);
  }
});
