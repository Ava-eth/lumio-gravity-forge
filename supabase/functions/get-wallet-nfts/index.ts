import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface InfuraNFT {
  contract: string;
  tokenId: string;
  supply: string;
  type: string;
  name?: string;
  description?: string;
  image?: string;
  metadata?: {
    name?: string;
    description?: string;
    image?: string;
    attributes?: Array<{ trait_type: string; value: string }>;
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { walletAddress, chainId = "8866" } = await req.json(); // 8866 is Lumio testnet
    
    if (!walletAddress) {
      return new Response(
        JSON.stringify({ error: "Wallet address is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const INFURA_API_KEY = Deno.env.get("INFURA_API_KEY");
    const INFURA_API_SECRET = Deno.env.get("INFURA_API_SECRET");

    if (!INFURA_API_KEY || !INFURA_API_SECRET) {
      return new Response(
        JSON.stringify({ error: "Infura credentials not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create base64 auth header
    const authHeader = btoa(`${INFURA_API_KEY}:${INFURA_API_SECRET}`);
    
    console.log(`Fetching NFTs for wallet: ${walletAddress} on chain: ${chainId}`);

    // Fetch NFTs from Infura NFT API
    const response = await fetch(
      `https://nft.api.infura.io/networks/${chainId}/accounts/${walletAddress}/assets/nfts`,
      {
        headers: {
          "Authorization": `Basic ${authHeader}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Infura API error:", response.status, errorText);
      return new Response(
        JSON.stringify({ 
          error: "Failed to fetch NFTs from blockchain",
          details: errorText 
        }),
        { status: response.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    const nfts: InfuraNFT[] = data.assets || [];

    console.log(`Found ${nfts.length} NFTs for wallet ${walletAddress}`);

    // Transform Infura NFT data to our format
    const transformedNFTs = nfts.map((nft) => ({
      contract_address: nft.contract,
      token_id: nft.tokenId,
      name: nft.metadata?.name || nft.name || `NFT #${nft.tokenId}`,
      description: nft.metadata?.description || nft.description || "",
      image_url: nft.metadata?.image || nft.image || "",
      attributes: nft.metadata?.attributes || [],
      type: nft.type,
      supply: nft.supply,
      source: "blockchain"
    }));

    return new Response(
      JSON.stringify({ 
        success: true,
        count: transformedNFTs.length,
        nfts: transformedNFTs 
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );

  } catch (error) {
    console.error("Error in get-wallet-nfts:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error occurred" 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
