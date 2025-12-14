import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { ethers } from "https://esm.sh/ethers@6.7.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { walletAddress, contractAddresses } = await req.json();

    if (!walletAddress) {
      return new Response(JSON.stringify({ success: false, error: "Wallet address is required" }), {
        status: 400,
        headers: corsHeaders,
      });
    }

    const INFURA_API_KEY = Deno.env.get("INFURA_API_KEY") || (await Deno.env.get("SUPABASE_INFURA_KEY"));

    if (!INFURA_API_KEY) {
      console.error("❌ Missing Infura API key in environment variables");
      return new Response(JSON.stringify({ success: false, error: "Infura API key not found" }), {
        status: 500,
        headers: corsHeaders,
      });
    }

    const provider = new ethers.JsonRpcProvider(`https://mainnet.infura.io/v3/${INFURA_API_KEY}`);

    const ERC721_ABI = [
      "function balanceOf(address owner) view returns (uint256)",
      "function tokenOfOwnerByIndex(address owner, uint256 index) view returns (uint256)",
      "function tokenURI(uint256 tokenId) view returns (string)",
    ];

    const nfts: any[] = [];

    console.log("🔍 Fetching NFTs for wallet:", walletAddress);
    console.log("🧩 Checking contracts:", contractAddresses);

    for (const contractAddress of contractAddresses || []) {
      try {
        const contract = new ethers.Contract(contractAddress, ERC721_ABI, provider);
        const balance = await contract.balanceOf(walletAddress);
        console.log(`✅ Contract ${contractAddress} balance: ${balance.toString()}`);

        for (let i = 0; i < Math.min(balance, 20); i++) {
          try {
            const tokenId = await contract.tokenOfOwnerByIndex(walletAddress, i);
            const tokenURI = await contract.tokenURI(tokenId);
            console.log(`🎨 TokenId: ${tokenId}, TokenURI: ${tokenURI}`);

            let metadata: any = null;
            try {
              if (tokenURI.startsWith("ipfs://")) {
                const ipfsUrl = tokenURI.replace("ipfs://", "https://ipfs.io/ipfs/");
                const res = await fetch(ipfsUrl);
                metadata = await res.json();
              } else if (tokenURI.startsWith("http")) {
                const res = await fetch(tokenURI);
                metadata = await res.json();
              }
            } catch (metaErr) {
              console.error(`⚠️ Error fetching metadata for ${tokenId}:`, metaErr);
            }

            nfts.push({
              contractAddress,
              tokenId: tokenId.toString(),
              tokenURI,
              metadata: metadata || {},
            });
          } catch (tokenErr) {
            console.error(`🚫 Error fetching token data for contract ${contractAddress}:`, tokenErr);
          }
        }
      } catch (contractErr) {
        console.error(`💥 Error with contract ${contractAddress}:`, contractErr);
      }
    }

    console.log(`✅ Done. Found ${nfts.length} NFTs total.`);

    return new Response(JSON.stringify({ success: true, count: nfts.length, nfts }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    console.error("🔥 Top-level error:", err);
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    return new Response(JSON.stringify({ success: false, error: errorMessage }), { status: 500, headers: corsHeaders });
  }
});
