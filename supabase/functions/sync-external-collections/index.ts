import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const INDEXER_BASE_URL = "https://lumio-nft-api.possibleorieke.workers.dev/v1";

interface IndexerCollection {
  contract_address: string;
  name: string;
  symbol?: string;
  profile_image?: string | null;
  image_url?: string | null;
  total_supply?: number;
  is_verified?: boolean;
  deployer_address?: string;
  stats?: {
    nft_count: number;
    unique_holders: number;
    listed_count: number;
  };
}

/**
 * Sync External Collections to marketplace_collections table
 * This runs periodically to keep external Gravity collections up to date
 */
serve(async (req) => {
  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    console.log("🔄 Starting external collections sync...");

    // Fetch external collections from indexer
    const response = await fetch(
      `${INDEXER_BASE_URL}/collections?page=1&limit=200&verified_only=false`
    );

    if (!response.ok) {
      throw new Error(`Indexer API error: ${response.status}`);
    }

    const data = await response.json();
    const collections: IndexerCollection[] = data.success ? data.data : data;

    console.log(`📊 Fetched ${collections.length} external collections from indexer`);

    // Filter out Invalid/Spam
    const validCollections = collections.filter(
      (col) => col.name && col.name !== "Invalid/Spam"
    );

    console.log(`✅ ${validCollections.length} valid external collections`);

    // Batch upsert to marketplace_collections
    const upsertPromises = validCollections.map(async (col) => {
      try {
        // Resolve IPFS URLs
        const imageUrl = col.profile_image || col.image_url || "";
        const resolvedImage = imageUrl.startsWith("ipfs://")
          ? imageUrl.replace("ipfs://", "https://gateway.pinata.cloud/ipfs/")
          : imageUrl;

        // Fetch floor price from database
        const { data: floorData } = await supabaseClient.rpc(
          "calculate_external_collection_floor_price",
          {
            p_collection_address: col.contract_address.toLowerCase(),
          }
        );

        // Fetch sales data for volume calculation
        const { data: sales } = await supabaseClient
          .from("activities")
          .select("price, created_at")
          .eq("collection_address", col.contract_address.toLowerCase())
          .eq("activity_type", "sale")
          .not("price", "is", null);

        // Calculate time-based volumes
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
        const volume7dTo14d = volume7d - volume24h;
        const volumeChange24h =
          volume24h > 0 && sales24h.length > 0
            ? ((volume24h - (totalVolume - volume24h)) / (totalVolume - volume24h)) * 100
            : volume24h > 0
            ? 100
            : 0;
        const volumeChange7d =
          volume7dTo14d > 0
            ? ((volume7d - volume7dTo14d) / volume7dTo14d) * 100
            : volume7d > 0
            ? 100
            : 0;

        const avgPrice = sales && sales.length > 0 ? totalVolume / sales.length : 0;
        const highestSale =
          sales && sales.length > 0
            ? Math.max(...sales.map((s) => Number(s.price)))
            : 0;

        // Upsert to marketplace_collections
        const { error } = await supabaseClient
          .from("marketplace_collections")
          .upsert(
            {
              collection_address: col.contract_address,
              collection_name: col.name,
              collection_symbol: col.symbol || null,
              collection_image: resolvedImage,
              collection_type: "external",
              floor_price: floorData
                ? typeof floorData === "number"
                  ? floorData
                  : parseFloat(String(floorData)) || 0
                : 0,
              total_volume: totalVolume,
              volume_1h: volume1h,
              volume_24h: volume24h,
              volume_7d: volume7d,
              volume_change_24h: volumeChange24h,
              volume_change_7d: volumeChange7d,
              total_supply: col.total_supply || 0,
              unique_holders: col.stats?.unique_holders || 0,
              total_holders: col.stats?.unique_holders || 0,
              total_sales: sales?.length || 0,
              sales_1h: sales1h.length,
              sales_24h: sales24h.length,
              sales_7d: sales7d.length,
              listed_count: col.stats?.listed_count || 0,
              avg_price: avgPrice,
              highest_sale: highestSale,
              is_verified: col.is_verified || false,
              deployer_address: col.deployer_address || null,
              last_synced_at: new Date().toISOString(),
              stats_updated_at: new Date().toISOString(),
            },
            {
              onConflict: "collection_address",
            }
          );

        if (error) {
          console.error(`❌ Error upserting ${col.name}:`, error.message);
        }
      } catch (err: any) {
        console.error(`❌ Error processing ${col.contract_address}:`, err.message);
      }
    });

    // Process in batches of 10 to avoid overwhelming the database
    for (let i = 0; i < upsertPromises.length; i += 10) {
      const batch = upsertPromises.slice(i, i + 10);
      await Promise.all(batch);
      console.log(`✅ Processed batch ${Math.floor(i / 10) + 1}/${Math.ceil(upsertPromises.length / 10)}`);
    }

    console.log("🎉 External collections sync completed successfully");

    return new Response(
      JSON.stringify({
        success: true,
        message: "External collections synced successfully",
        count: validCollections.length,
      }),
      {
        headers: { "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error: any) {
    console.error("❌ Error syncing external collections:", error);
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
