import { useQuery } from "@tanstack/react-query";

export function useBlockchainNFTs(walletAddress: string, contractAddresses: string[]) {
  return useQuery({
    queryKey: ["blockchainNFTs", walletAddress, contractAddresses],
    queryFn: async () => {
      console.log("🔗 Calling get-wallet-nfts function...");
      const res = await fetch(`/api/get-wallet-nfts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress, contractAddresses }),
      });

      const data = await res.json();
      console.log("🧩 NFT API response:", data);

      if (!data.success) {
        console.error("⚠️ NFT API error:", data.error);
        return [];
      }

      return (
        data.nfts?.map((n: any) => ({
          contract_address: n.contractAddress,
          token_id: n.tokenId,
          name: n.metadata?.name || `NFT #${n.tokenId}`,
          description: n.metadata?.description || "No description",
          image_url: n.metadata?.image?.replace("ipfs://", "https://ipfs.io/ipfs/") || "",
          attributes: n.metadata?.attributes || [],
          source: "blockchain",
        })) || []
      );
    },
    enabled: !!walletAddress && contractAddresses?.length > 0,
    staleTime: 60000,
    retry: 1,
  });
}
