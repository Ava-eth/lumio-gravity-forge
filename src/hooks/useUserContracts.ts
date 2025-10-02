import { useEffect, useState } from "react";
import { useWallet } from "@/hooks/useWallet";
import { useReadContract } from "wagmi";
import { NFT_COLLECTION_FACTORY_CONFIG, NFT_COLLECTION_ABI } from "@/config/contracts";

export interface UserContract {
  contractAddress: string;
  name: string;
  symbol: string;
  totalSupply: number;
  maxSupply: number;
  mintPrice: string;
}

export function useUserContracts() {
  const { address } = useWallet();
  const [contracts, setContracts] = useState<UserContract[]>([]);
  const [loading, setLoading] = useState(true);

  // Step 1: fetch deployed contracts from factory
  const { data: deployedCollections } = useReadContract({
    ...NFT_COLLECTION_FACTORY_CONFIG,
    functionName: "getDeployedCollections",
  });

  useEffect(() => {
    if (!deployedCollections) {
      setContracts([]);
      setLoading(false);
      return;
    }

    const fetchContracts = async () => {
      try {
        const results: UserContract[] = [];

        for (const contractAddress of deployedCollections as string[]) {
          // Read data directly from contract using viem
          const [name, symbol, totalSupply, maxSupply, mintPrice] =
            await Promise.all([
              window.client.readContract({
                address: contractAddress as `0x${string}`,
                abi: NFT_COLLECTION_ABI,
                functionName: "name",
              }),
              window.client.readContract({
                address: contractAddress as `0x${string}`,
                abi: NFT_COLLECTION_ABI,
                functionName: "symbol",
              }),
              window.client.readContract({
                address: contractAddress as `0x${string}`,
                abi: NFT_COLLECTION_ABI,
                functionName: "totalSupply",
              }),
              window.client.readContract({
                address: contractAddress as `0x${string}`,
                abi: NFT_COLLECTION_ABI,
                functionName: "maxSupply",
              }),
              window.client.readContract({
                address: contractAddress as `0x${string}`,
                abi: NFT_COLLECTION_ABI,
                functionName: "mintPrice",
              }),
            ]);

          results.push({
            contractAddress,
            name: String(name),
            symbol: String(symbol),
            totalSupply: Number(totalSupply),
            maxSupply: Number(maxSupply),
            mintPrice: mintPrice?.toString?.() || "0",
          });
        }

        setContracts(results);
      } catch (err) {
        console.error("❌ Error fetching contracts:", err);
        setContracts([]);
      } finally {
        setLoading(false);
      }
    };

    fetchContracts();
  }, [deployedCollections, address]);

  return { contracts, loading };
}
