/**
 * ⚠️ DEPRECATED - This edge function is no longer used
 * 
 * Reason: We now call Gravity Explorer API directly from the frontend using GravityExplorerAPI service
 * Location: src/services/gravityExplorerApi.ts
 * 
 * Benefits of direct calls:
 * - Reduced latency (no proxy hop)
 * - Better error handling in frontend
 * - Simplified architecture
 * - No additional edge function costs
 * 
 * This file is kept for reference only and can be safely deleted.
 * Last used: December 2025
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Return deprecation notice
  return new Response(
    JSON.stringify({ 
      error: "This endpoint is deprecated",
      message: "Gravity Explorer API is now called directly from the frontend. See src/services/gravityExplorerApi.ts",
      deprecated_since: "December 2025",
      replacement: "Use GravityExplorerAPI service methods directly"
    }),
    { 
      status: 410, // Gone
      headers: { 
        ...corsHeaders, 
        "Content-Type": "application/json"
      } 
    }
  );
});
