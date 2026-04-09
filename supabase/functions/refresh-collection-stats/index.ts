import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

/**
 * Refresh marketplace_collections stats from actual data sources:
 * - listed_count: from marketplace_items + external_marketplace_items (active)
 * - sales/volume stats: from activities table
 * - floor_price: from minimum active listing price
 * 
 * This should be called periodically (e.g., every 10 minutes via cron)
 */
serve(async (req) => {
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  };

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    console.log("🔄 Refreshing marketplace collection stats...");

    // 1. Get all collections
    const { data: collections, error: colError } = await supabase
      .from("marketplace_collections")
      .select("collection_address, collection_name, chain_id");

    if (colError) throw colError;
    console.log(`📊 Processing ${collections?.length || 0} collections`);

    // 2. Get all active listings counts (batch)
    const { data: lumioListings } = await supabase
      .from("marketplace_items")
      .select("contract_address")
      .eq("is_active", true);

    const { data: externalListings } = await supabase
      .from("external_marketplace_items")
      .select("collection_address")
      .eq("is_active", true);

    // Build listed count map
    const listedMap = new Map<string, number>();
    for (const l of lumioListings || []) {
      if (!l.contract_address) continue;
      const addr = l.contract_address.toLowerCase();
      listedMap.set(addr, (listedMap.get(addr) || 0) + 1);
    }
    for (const l of externalListings || []) {
      const addr = l.collection_address.toLowerCase();
      listedMap.set(addr, (listedMap.get(addr) || 0) + 1);
    }

    // 3. Get all sales from activities (batch)
    const { data: allSales } = await supabase
      .from("activities")
      .select("collection_address, price, created_at")
      .eq("activity_type", "sale")
      .not("price", "is", null)
      .gt("price", 0);

    // Build sales/volume maps
    const now = Date.now();
    const oneHourAgo = now - 60 * 60 * 1000;
    const oneDayAgo = now - 24 * 60 * 60 * 1000;
    const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;

    const statsMap = new Map<string, {
      sales_1h: number; sales_24h: number; sales_7d: number; total_sales: number;
      volume_1h: number; volume_24h: number; volume_7d: number; total_volume: number;
    }>();

    for (const sale of allSales || []) {
      if (!sale.collection_address) continue;
      const addr = sale.collection_address.toLowerCase();
      const ts = new Date(sale.created_at).getTime();
      const price = Number(sale.price) || 0;

      if (!statsMap.has(addr)) {
        statsMap.set(addr, {
          sales_1h: 0, sales_24h: 0, sales_7d: 0, total_sales: 0,
          volume_1h: 0, volume_24h: 0, volume_7d: 0, total_volume: 0,
        });
      }
      const s = statsMap.get(addr)!;
      s.total_sales++;
      s.total_volume += price;
      if (ts >= sevenDaysAgo) { s.sales_7d++; s.volume_7d += price; }
      if (ts >= oneDayAgo) { s.sales_24h++; s.volume_24h += price; }
      if (ts >= oneHourAgo) { s.sales_1h++; s.volume_1h += price; }
    }

    // 4. Get floor prices from active listings (batch)
    const { data: lumioFloorListings } = await supabase
      .from("marketplace_items")
      .select("contract_address, price")
      .eq("is_active", true)
      .eq("listing_type", "fixed")
      .gt("price", 0);

    const { data: externalFloorListings } = await supabase
      .from("external_marketplace_items")
      .select("collection_address, price")
      .eq("is_active", true)
      .gt("price", 0);

    const floorMap = new Map<string, number>();
    for (const l of lumioFloorListings || []) {
      if (!l.contract_address) continue;
      const addr = l.contract_address.toLowerCase();
      const price = Number(l.price) || 0;
      if (price > 0 && (!floorMap.has(addr) || price < floorMap.get(addr)!)) {
        floorMap.set(addr, price);
      }
    }
    for (const l of externalFloorListings || []) {
      const addr = l.collection_address.toLowerCase();
      const price = Number(l.price) || 0;
      if (price > 0 && (!floorMap.has(addr) || price < floorMap.get(addr)!)) {
        floorMap.set(addr, price);
      }
    }

    // 5. Update each collection
    let updated = 0;
    for (const col of collections || []) {
      const addr = col.collection_address.toLowerCase();
      const listed = listedMap.get(addr) || 0;
      const sales = statsMap.get(addr);
      const floor = floorMap.get(addr);

      const updateData: Record<string, any> = {
        listed_count: listed,
        stats_updated_at: new Date().toISOString(),
      };

      if (sales) {
        updateData.sales_1h = sales.sales_1h;
        updateData.sales_24h = sales.sales_24h;
        updateData.sales_7d = sales.sales_7d;
        updateData.total_sales = sales.total_sales;
        updateData.volume_1h = sales.volume_1h;
        updateData.volume_24h = sales.volume_24h;
        updateData.volume_7d = sales.volume_7d;
        updateData.total_volume = sales.total_volume;
      }

      if (floor !== undefined) {
        updateData.floor_price = floor;
      }

      const { error } = await supabase
        .from("marketplace_collections")
        .update(updateData)
        .eq("collection_address", col.collection_address);

      if (error) {
        console.error(`❌ Error updating ${col.collection_name}:`, error.message);
      } else {
        if (listed > 0 || sales) updated++;
      }
    }

    console.log(`✅ Updated stats for ${updated} collections with activity`);

    return new Response(
      JSON.stringify({ success: true, updated, total: collections?.length || 0 }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error: any) {
    console.error("❌ Error refreshing stats:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { headers: { "Content-Type": "application/json" }, status: 500 }
    );
  }
});
