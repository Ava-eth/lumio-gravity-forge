import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface NFTMetadata {
  name?: string;
  description?: string;
  image?: string;
  attributes?: Array<{ trait_type: string; value: string }>;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { walletAddress, contractAddresses } = await req.json();
    
    if (!walletAddress) {
      return new Response(
        JSON.stringify({ error: "Wallet address is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const INFURA_API_KEY = Deno.env.get("INFURA_API_KEY");

    if (!INFURA_API_KEY) {
      return new Response(
        JSON.stringify({ error: "Infura API key not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Fetching NFTs for wallet: ${walletAddress}`);
    
    // Use Infura's Ethereum mainnet endpoint as fallback
    const INFURA_RPC = `https://mainnet.infura.io/v3/${INFURA_API_KEY}`;
    
    const nfts: any[] = [];

    // If contract addresses provided, query those specific contracts
    if (contractAddresses && Array.isArray(contractAddresses)) {
      for (const contractAddr of contractAddresses) {
        try {
          console.log(`Checking NFT balance for contract: ${contractAddr}`);
          
          // ERC721 balanceOf method signature
          const balanceOfData = `0x70a08231${walletAddress.slice(2).padStart(64, '0')}`;
          
          const balanceResponse = await fetch(INFURA_RPC, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              jsonrpc: "2.0",
              id: 1,
              method: "eth_call",
              params: [
                {
                  to: contractAddr,
                  data: balanceOfData,
                },
                "latest",
              ],
            }),
          });

          const balanceResult = await balanceResponse.json();
          
          if (balanceResult.result && balanceResult.result !== "0x0000000000000000000000000000000000000000000000000000000000000000") {
            const balance = parseInt(balanceResult.result, 16);
            console.log(`Found ${balance} NFTs in contract ${contractAddr}`);
            
            // Get token IDs owned by this wallet (simplified - would need events in production)
            for (let i = 0; i < Math.min(balance, 10); i++) {
              nfts.push({
                contract_address: contractAddr,
                token_id: i.toString(),
                name: `NFT #${i}`,
                description: `NFT from contract ${contractAddr}`,
                image_url: "",
                attributes: [],
                source: "blockchain",
              });
            }
          }
        } catch (error) {
          console.error(`Error fetching from contract ${contractAddr}:`, error);
        }
      }
    }

    console.log(`Found ${nfts.length} NFTs total`);

    return new Response(
      JSON.stringify({ 
        success: true,
        count: nfts.length,
        nfts: nfts 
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