// supabase/functions/get-wallet-nfts/index.ts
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
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { walletAddress, contractAddresses } = await req.json();
    if (!walletAddress) {
      return new Response(JSON.stringify({ error: "Wallet address is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const INFURA_API_KEY = Deno.env.get("INFURA_API_KEY");
    if (!INFURA_API_KEY) {
      return new Response(JSON.stringify({ error: "INFURA_API_KEY not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const INFURA_RPC = `https://mainnet.infura.io/v3/${INFURA_API_KEY}`;
    const nfts: any[] = [];

    for (const contractAddr of contractAddresses || []) {
      try {
        // ERC721 balanceOf(wallet)
        const balanceOfData = `0x70a08231${walletAddress.slice(2).padStart(64, "0")}`;

        const balanceResponse = await fetch(INFURA_RPC, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "eth_call",
            params: [{ to: contractAddr, data: balanceOfData }, "latest"],
          }),
        });

        const balanceResult = await balanceResponse.json();
        const balance = parseInt(balanceResult.result || "0x0", 16);
        if (!balance) continue;

        // Try to read tokenURI(0), tokenURI(1) etc.
        for (let i = 0; i < Math.min(balance, 10); i++) {
          const tokenIdHex = "0x" + i.toString(16).padStart(64, "0");
          const tokenURIData = `0xc87b56dd${tokenIdHex}`; // tokenURI(uint256)

          const uriResponse = await fetch(INFURA_RPC, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              jsonrpc: "2.0",
              id: 2,
              method: "eth_call",
              params: [{ to: contractAddr, data: tokenURIData }, "latest"],
            }),
          });

          const uriResult = await uriResponse.json();
          let tokenURI = uriResult.result ? decodeURIFromHex(uriResult.result) : null;
          let metadata: NFTMetadata | null = null;

          if (tokenURI && tokenURI.startsWith("ipfs://")) {
            const ipfsLink = tokenURI.replace("ipfs://", "https://ipfs.io/ipfs/");
            try {
              const metaResponse = await fetch(ipfsLink);
              metadata = await metaResponse.json();
            } catch {
              metadata = { name: `NFT #${i}`, description: "", image: "" };
            }
          }

          nfts.push({
            contract_address: contractAddr,
            token_id: i.toString(),
            name: metadata?.name || `NFT #${i}`,
            description: metadata?.description || "",
            image_url: metadata?.image
              ? metadata.image.startsWith("ipfs://")
                ? metadata.image.replace("ipfs://", "https://ipfs.io/ipfs/")
                : metadata.image
              : "",
            attributes: metadata?.attributes || [],
          });
        }
      } catch (err) {
        console.error(`Error fetching from contract ${contractAddr}:`, err);
      }
    }

    return new Response(JSON.stringify({ success: true, count: nfts.length, nfts }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in get-wallet-nfts:", error);
    return new Response(JSON.stringify({ error: error.message || "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

// helper: decode hex to readable string
function decodeURIFromHex(hex: string): string {
  try {
    const str = Buffer.from(hex.replace(/^0x/, ""), "hex")
      .toString("utf8")
      .replace(/\u0000/g, "");
    return str.split("https").length > 1 ? "https" + str.split("https")[1] : str;
  } catch {
    return "";
  }
}
