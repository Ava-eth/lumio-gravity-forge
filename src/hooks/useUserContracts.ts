import { useEffect, useState } from "react";
import { useWallet } from "@/hooks/useWallet";
import { useReadContract } from "wagmi";
import { NFT_COLLECTION_FACTORY_CONFIG } from "@/config/contracts";

// shape of one deployed NFT contract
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

  // Step 1: get all deployed contracts from factory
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

        // loop each deployed collection address
        for (const contractAddress of deployedCollections as string[]) {
          // query each contract directly
          // (pseudo-code: depends on your ABI setup)
          const [name, symbol, totalSupply, maxSupply, mintPrice] =
            await Promise.all([
              // read name
              window.ethereum.request({
                method: "eth_call",
                params: [{ to: contractAddress, data: /* name() ABI encoded */ }],
              }),
              // same for symbol, totalSupply, etc.
            ]);

          results.push({
            contractAddress,
            name,
            symbol,
            totalSupply: Number(totalSupply),
            maxSupply: Number(maxSupply),
            mintPrice,
          });
        }

        setContracts(results);
      } catch (err) {
        console.error("Error fetching contracts:", err);
        setContracts([]);
      } finally {
        setLoading(false);
      }
    };

    fetchContracts();
  }, [deployedCollections, address]);

  return { contracts, loading };
}
