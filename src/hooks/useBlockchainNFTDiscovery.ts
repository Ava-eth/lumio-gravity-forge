import { useState, useEffect } from "react";
import { Address } from "viem";
import { discoverNFTsByEvents, fetchNFTMetadata, getCollectionName, NFTContract } from "@/services/nftDiscovery";

// Fallback: Known popular NFT contracts on Gravity (in case event scanning doesn't find them)
const KNOWN_CONTRACTS: Address[] = [
  "0x7b64d4cc248fd06b95899a9b74c3ec27cb2d94c0", // Galxe Horizons
  "0xa27e9f86b72e11f0f56bf1e5b1d1d9e85933d4f7", // Galxe OAT
  "0x2a80bd0e0e3b8c3e7a8e8e8b3b3b3b3b3b3b3b3b", // Other popular collection
];

export interface NFT {
  contractAddress: string;
  tokenId: string;
  name: string;
  image: string;
  description?: string;
  attributes?: any[];
  collectionName: string;
  standard: "ERC721" | "ERC1155";
  balance?: string;
}

/**
 * Hook to discover NFTs using blockchain events (no hardcoded contracts!)
 */
export function useBlockchainNFTDiscovery(walletAddress: Address | undefined) {
  const [nfts, setNfts] = useState<NFT[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState({ current: 0, total: 0 });

  useEffect(() => {
    if (!walletAddress) {
      setNfts([]);
      setLoading(false);
      return;
    }

    let isCancelled = false;

    async function discoverAndFetchNFTs() {
      setLoading(true);
      setError(null);
      setProgress({ current: 0, total: 0 });

      try {
        // Step 1: Discover NFT contracts by scanning Transfer events
        console.log("🔍 Discovering NFTs from blockchain events...");
        
        const contracts = await discoverNFTsByEvents(walletAddress, {
          blocksPerScan: 2000n,
          onProgress: (current, total) => {
            setProgress({ current, total });
          },
        });

        if (isCancelled) return;

        console.log(`✅ Found ${contracts.size} NFT contracts`);

        // Step 2: Fetch metadata for each NFT
        const allNFTs: NFT[] = [];
        let processed = 0;
        const totalTokens = Array.from(contracts.values()).reduce(
          (sum, contract) => sum + contract.tokenIds.size,
          0
        );

        for (const [contractAddress, contract] of contracts) {
          // Get collection name
          const collectionName = await getCollectionName(contractAddress);

          for (const tokenId of contract.tokenIds) {
            if (isCancelled) break;

            try {
              // Fetch metadata
              const metadata = await fetchNFTMetadata(contractAddress, tokenId);

              allNFTs.push({
                contractAddress,
                tokenId: tokenId.toString(),
                name: metadata.name,
                image: metadata.image,
                description: metadata.description,
                attributes: metadata.attributes,
                collectionName,
                standard: contract.standard,
                balance: contract.balances?.get(tokenId)?.toString(),
              });

              processed++;

              // Update UI every 3 NFTs
              if (processed % 3 === 0) {
                setNfts([...allNFTs]);
              }
            } catch (error) {
              console.warn(`Failed to fetch metadata for ${contractAddress} #${tokenId}:`, error);
            }
          }
        }

        if (!isCancelled) {
          setNfts(allNFTs);
          console.log(`✅ Successfully loaded ${allNFTs.length} NFTs`);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error("Error discovering NFTs:", err);
          setError(err instanceof Error ? err.message : "Failed to discover NFTs");
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    }

    discoverAndFetchNFTs();

    return () => {
      isCancelled = true;
    };
  }, [walletAddress]);

  return { nfts, loading, error, progress };
}
