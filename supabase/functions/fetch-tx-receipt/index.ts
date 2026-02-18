import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { txHash } = await req.json();
    
    const resp = await fetch("https://rpc.gravity.xyz", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "eth_getTransactionReceipt",
        params: [txHash],
      }),
    });

    const data = await resp.json();
    const logs = data.result?.logs || [];
    
    // Parse logs to find ProjectCreated event
    const parsed = logs.map((log: any, i: number) => ({
      index: i,
      address: log.address,
      topics: log.topics?.map((t: string) => ({
        hex: t,
        decimal: parseInt(t, 16),
      })),
      data: log.data,
    }));

    return new Response(JSON.stringify({ logs: parsed, status: data.result?.status }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
