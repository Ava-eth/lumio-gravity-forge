import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

/**
 * Update Collection Stats in marketplace_collections table
 * This runs periodically to update stats for Lumio Factory collections
 * Can also be triggered manually for specific collections
 */
serve(async (req) => {
  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Optional: Get specific collection address from request
    const { collection_address } = await req.json().catch(() => ({}));

    console.log("🔄 Starting collection stats update...");

    // Get collections to update
    let collectionsToUpdate;
    if (collection_address) {
      const { data } = await supabaseClient
        .from("marketplace_collections")
        .select("collection_address")
        .eq("collection_address", collection_address.toLowerCase())
        .eq("collection_type", "lumio_factory");
      collectionsToUpdate = data || [];
    } else {
      const { data } = await supabaseClient
        .from("marketplace_collections")
        .select("collection_address")
        .eq("collection_type", "lumio_factory");
      collectionsToUpdate = data || [];
    }

    console.log(`📊 Updating stats for ${collectionsToUpdate.length} collections`);

    // Update stats for each collection
    for (const col of collectionsToUpdate) {
      try {
        const address = col.collection_address.toLowerCase();

        // Fetch sales activities
        const { data: sales } = await supabaseClient
          .from("activities")
          .select("price, created_at")
          .eq("collection_address", address)
          .eq("activity_type", "sale")
          .not("price", "is", null);

        // Calculate time-based metrics
        const now = Date.now();
        const oneHourAgo = now - 60 * 60 * 1000;
        const oneDayAgo = now - 24 * 60 * 60 * 1000;
        const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;

        const sales1h =
          sales?.filter((s) => new Date(s.created_at).getTime() >= oneHourAgo) || [];
        const sales24h =
          sales?.filter((s) => new Date(s.created_at).getTime() >= oneDayAgo) || [];
        const sales7d =
          sales?.filter((s) => new Date(s.created_at).getTime() >= sevenDaysAgo) || [];

        const totalVolume = sales?.reduce((sum, s) => sum + Number(s.price), 0) || 0;
        const volume1h = sales1h.reduce((sum, s) => sum + Number(s.price), 0);
        const volume24h = sales24h.reduce((sum, s) => sum + Number(s.price), 0);
        const volume7d = sales7d.reduce((sum, s) => sum + Number(s.price), 0);

        // Calculate volume changes
        const previousVolume24h = totalVolume - volume24h;
        const volumeChange24h =
          previousVolume24h > 0
            ? ((volume24h - previousVolume24h) / previousVolume24h) * 100
            : volume24h > 0
            ? 100
            : 0;

        const volume7dTo14d = totalVolume - volume7d;
        const volumeChange7d =
          volume7dTo14d > 0
            ? ((volume7d - volume7dTo14d) / volume7dTo14d) * 100
            : volume7d > 0
            ? 100
            : 0;

        // Get floor price
        const { data: floorData } = await supabaseClient.rpc(
          "get_collection_floor_price",
          { p_collection_address: address }
        );

        const floorPrice = floorData || 0;

        // Get unique holders count from nft_metadata (PRIMARY NFT table)
        const { data: holdersData } = await supabaseClient
          .from("nft_metadata")
          .select("owner_address")
          .eq("collection_address", address.toLowerCase())
          .not("owner_address", "is", null);

        const uniqueHolders = new Set(
          holdersData?.map((h) => h.owner_address?.toLowerCase()).filter(Boolean)
        ).size;

        // Get listed count
        const { data: listedData } = await supabaseClient
          .from("marketplace_items")
          .select("id", { count: "exact" })
          .eq("collection_address", address)
          .eq("is_sold", false)
          .eq("is_cancelled", false);

        const listedCount = listedData?.length || 0;

        // Calculate avg and highest sale
        const avgPrice = sales && sales.length > 0 ? totalVolume / sales.length : 0;
        const highestSale =
          sales && sales.length > 0
            ? Math.max(...sales.map((s) => Number(s.price)))
            : 0;

        // Update marketplace_collections
        const { error } = await supabaseClient
          .from("marketplace_collections")
          .update({
            floor_price: floorPrice,
            total_volume: totalVolume,
            volume_1h: volume1h,
            volume_24h: volume24h,
            volume_7d: volume7d,
            volume_change_24h: volumeChange24h,
            volume_change_7d: volumeChange7d,
            total_holders: uniqueHolders,
            unique_holders: uniqueHolders,
            total_sales: sales?.length || 0,
            sales_1h: sales1h.length,
            sales_24h: sales24h.length,
            sales_7d: sales7d.length,
            listed_count: listedCount,
            avg_price: avgPrice,
            highest_sale: highestSale,
            stats_updated_at: new Date().toISOString(),
            last_synced_at: new Date().toISOString(),
          })
          .eq("collection_address", address);

        if (error) {
          console.error(`❌ Error updating ${address}:`, error.message);
        } else {
          console.log(`✅ Updated stats for ${address}`);
        }
      } catch (err: any) {
        console.error(`❌ Error processing ${col.collection_address}:`, err.message);
      }
    }

    console.log("🎉 Collection stats update completed");

    return new Response(
      JSON.stringify({
        success: true,
        message: "Collection stats updated successfully",
        count: collectionsToUpdate.length,
      }),
      {
        headers: { "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error: any) {
    console.error("❌ Error updating collection stats:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        headers: { "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});
