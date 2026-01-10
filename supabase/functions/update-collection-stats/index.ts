import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

/**
 * Update Collection Stats in marketplace_collections table
 * This runs periodically to update stats for ALL collections (Lumio Factory + External)
 * Can also be triggered manually for specific collections
 * 
 * IMPORTANT: Also syncs any missing Lumio Factory collections from user_contracts
 */
serve(async (req) => {
  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Optional: Get specific collection address or type from request
    const { collection_address, collection_type } = await req.json().catch(() => ({}));

    console.log("🔄 Starting collection stats update...");

    // STEP 1: Sync any missing Lumio Factory collections from user_contracts
    // This ensures all deployed collections are in marketplace_collections
    console.log("📋 Checking for missing Lumio Factory collections...");
    
    const { data: missingCollections } = await supabaseClient
      .from("user_contracts")
      .select(`
        contract_address,
        contract_name,
        contract_symbol,
        display_image,
        max_supply,
        is_verified,
        is_featured,
        category,
        deployed_at,
        user_id,
        users!inner(wallet_address)
      `)
      .not("contract_address", "in", `(SELECT collection_address FROM marketplace_collections WHERE collection_type = 'lumio_factory')`);

    // Actually, the above query won't work. Let's do it properly:
    const { data: allUserContracts } = await supabaseClient
      .from("user_contracts")
      .select(`
        contract_address,
        contract_name,
        contract_symbol,
        display_image,
        max_supply,
        is_verified,
        is_featured,
        category,
        deployed_at,
        users!inner(wallet_address)
      `);

    const { data: existingInMarketplace } = await supabaseClient
      .from("marketplace_collections")
      .select("collection_address")
      .eq("collection_type", "lumio_factory");

    const existingAddresses = new Set(
      (existingInMarketplace || []).map((c) => c.collection_address.toLowerCase())
    );

    const toSync = (allUserContracts || []).filter(
      (uc) => !existingAddresses.has(uc.contract_address.toLowerCase())
    );

    if (toSync.length > 0) {
      console.log(`📥 Syncing ${toSync.length} missing collections to marketplace_collections...`);
      
      for (const uc of toSync) {
        const { error: syncError } = await supabaseClient
          .from("marketplace_collections")
          .upsert({
            collection_address: uc.contract_address.toLowerCase(),
            collection_name: uc.contract_name,
            collection_symbol: uc.contract_symbol,
            collection_image: uc.display_image,
            collection_type: "lumio_factory",
            total_supply: uc.max_supply || 0,
            is_verified: uc.is_verified || false,
            is_featured: uc.is_featured || false,
            category: uc.category,
            deployer_address: (uc.users as any)?.wallet_address?.toLowerCase() || null,
            first_seen_at: uc.deployed_at || new Date().toISOString(),
            last_synced_at: new Date().toISOString(),
          }, { onConflict: "collection_address" });

        if (syncError) {
          console.error(`❌ Failed to sync ${uc.contract_name}:`, syncError.message);
        } else {
          console.log(`✅ Synced ${uc.contract_name} to marketplace_collections`);
        }
      }
    } else {
      console.log("✅ All Lumio Factory collections already in marketplace_collections");
    }

    // STEP 2: Get collections to update stats for (both Lumio Factory AND External)
    let collectionsToUpdate: { collection_address: string; collection_type: string }[] = [];
    
    if (collection_address) {
      // Specific collection requested
      const { data } = await supabaseClient
        .from("marketplace_collections")
        .select("collection_address, collection_type")
        .eq("collection_address", collection_address.toLowerCase());
      collectionsToUpdate = data || [];
    } else if (collection_type) {
      // Specific type requested (lumio_factory or external)
      const { data } = await supabaseClient
        .from("marketplace_collections")
        .select("collection_address, collection_type")
        .eq("collection_type", collection_type);
      collectionsToUpdate = data || [];
    } else {
      // All collections (both types)
      const { data } = await supabaseClient
        .from("marketplace_collections")
        .select("collection_address, collection_type");
      collectionsToUpdate = data || [];
    }

    const lumioCount = collectionsToUpdate.filter(c => c.collection_type === "lumio_factory").length;
    const externalCount = collectionsToUpdate.filter(c => c.collection_type === "external").length;
    console.log(`📊 Updating stats for ${collectionsToUpdate.length} collections (${lumioCount} Lumio Factory, ${externalCount} External)`);

    // Update stats for each collection
    for (const col of collectionsToUpdate) {
      try {
        const address = col.collection_address.toLowerCase();
        const isExternal = col.collection_type === "external";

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

        // Get floor price - different RPC for external vs Lumio Factory
        let floorPrice = 0;
        if (isExternal) {
          const { data: floorData } = await supabaseClient.rpc(
            "calculate_external_collection_floor_price",
            { p_collection_address: address }
          );
          floorPrice = floorData || 0;
        } else {
          const { data: floorData } = await supabaseClient.rpc(
            "get_collection_floor_price",
            { p_collection_address: address }
          );
          floorPrice = floorData || 0;
        }

        // Get unique holders count from nft_metadata (PRIMARY NFT table)
        const { data: holdersData } = await supabaseClient
          .from("nft_metadata")
          .select("owner_address")
          .eq("collection_address", address.toLowerCase())
          .not("owner_address", "is", null);

        const uniqueHolders = new Set(
          holdersData?.map((h) => h.owner_address?.toLowerCase()).filter(Boolean)
        ).size;
        
        // Get total minted count from nft_metadata
        const totalMinted = holdersData?.length || 0;

        // Get listed count - different tables for external vs Lumio Factory
        let listedCount = 0;
        if (isExternal) {
          const { data: listedData } = await supabaseClient
            .from("external_marketplace_items")
            .select("id", { count: "exact" })
            .eq("collection_address", address)
            .eq("is_sold", false)
            .eq("is_cancelled", false);
          listedCount = listedData?.length || 0;
        } else {
          const { data: listedData } = await supabaseClient
            .from("marketplace_items")
            .select("id", { count: "exact" })
            .eq("collection_address", address)
            .eq("is_sold", false)
            .eq("is_cancelled", false);
          listedCount = listedData?.length || 0;
        }

        // Calculate avg and highest sale
        const avgPrice = sales && sales.length > 0 ? totalVolume / sales.length : 0;
        const highestSale =
          sales && sales.length > 0
            ? Math.max(...sales.map((s) => Number(s.price)))
            : 0;

        // Update marketplace_collections (PRIMARY stats table)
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
            total_supply: totalMinted > 0 ? totalMinted : undefined, // Only update if we have data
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
          console.error(`❌ Error updating marketplace_collections for ${address}:`, error.message);
        } else {
          console.log(`✅ Updated ${isExternal ? 'external' : 'lumio_factory'} stats for ${address.slice(0, 10)}...`);
        }
        
        // Also update user_contracts to keep total_minted in sync (Lumio Factory only)
        if (!isExternal && totalMinted > 0) {
          const { error: ucError } = await supabaseClient
            .from("user_contracts")
            .update({ 
              total_minted: totalMinted,
              updated_at: new Date().toISOString()
            })
            .eq("contract_address", address);
          
          if (ucError) {
            console.error(`❌ Error updating user_contracts for ${address}:`, ucError.message);
          }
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
        lumio_factory: lumioCount,
        external: externalCount,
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
