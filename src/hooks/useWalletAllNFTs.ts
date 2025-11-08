import { useState, useEffect } from "react";
import { usePublicClient } from "wagmi";
import { parseAbiItem } from "viem";

interface NFT {
  contractAddress: string;
  tokenId: string;
  name?: string;
  image?: string;
  collectionName?: string;
  standard: "ERC721" | "ERC1155";
  balance?: string;
}

const ERC721_TRANSFER_EVENT = parseAbiItem(
  "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)"
);

const ERC1155_TRANSFER_SINGLE_EVENT = parseAbiItem(
  "event TransferSingle(address indexed operator, address indexed from, address indexed to, uint256 id, uint256 value)"
);

const ERC1155_TRANSFER_BATCH_EVENT = parseAbiItem(
  "event TransferBatch(address indexed operator, address indexed from, address indexed to, uint256[] ids, uint256[] values)"
);

// Generic ERC721 ABI for checking ownership and metadata
const ERC721_ABI = [
  {
    inputs: [{ name: "tokenId", type: "uint256" }],
    name: "ownerOf",
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "tokenId", type: "uint256" }],
    name: "tokenURI",
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "name",
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

// Generic ERC1155 ABI
const ERC1155_ABI = [
  {
    inputs: [
      { name: "account", type: "address" },
      { name: "id", type: "uint256" },
    ],
    name: "balanceOf",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "id", type: "uint256" }],
    name: "uri",
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

export function useWalletAllNFTs(address: `0x${string}` | undefined) {
  const [nfts, setNfts] = useState<NFT[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const publicClient = usePublicClient();

  useEffect(() => {
    if (!address || !publicClient) {
      setNfts([]);
      return;
    }

    let isMounted = true;

    async function fetchNFTs() {
      if (!address || !publicClient) return;

      setLoading(true);
      setError(null);

      try {
        const currentBlock = await publicClient.getBlockNumber();
        const fromBlock = currentBlock - 1000000n; // Last ~1M blocks

        console.log("Fetching NFT transfers for", address);

        // Fetch ERC721 transfers TO this address
        const erc721Transfers = await publicClient.getLogs({
          event: ERC721_TRANSFER_EVENT,
          args: { to: address },
          fromBlock,
          toBlock: currentBlock,
        });

        console.log("Found ERC721 transfers:", erc721Transfers.length);

        // Fetch ERC1155 TransferSingle TO this address
        const erc1155SingleTransfers = await publicClient.getLogs({
          event: ERC1155_TRANSFER_SINGLE_EVENT,
          args: { to: address },
          fromBlock,
          toBlock: currentBlock,
        });

        console.log("Found ERC1155 single transfers:", erc1155SingleTransfers.length);

        // Fetch ERC1155 TransferBatch TO this address
        const erc1155BatchTransfers = await publicClient.getLogs({
          event: ERC1155_TRANSFER_BATCH_EVENT,
          args: { to: address },
          fromBlock,
          toBlock: currentBlock,
        });

        console.log("Found ERC1155 batch transfers:", erc1155BatchTransfers.length);

        // Process ERC721 transfers
        const erc721NFTs = new Map<string, { contractAddress: string; tokenId: string }>();
        
        for (const log of erc721Transfers) {
          if (!log.args.tokenId || !log.address) continue;
          const key = `${log.address}-${log.args.tokenId}`;
          erc721NFTs.set(key, {
            contractAddress: log.address,
            tokenId: log.args.tokenId.toString(),
          });
        }

        // Process ERC1155 transfers
        const erc1155NFTs = new Map<string, { contractAddress: string; tokenId: string }>();
        
        for (const log of erc1155SingleTransfers) {
          if (!log.args.id || !log.address) continue;
          const key = `${log.address}-${log.args.id}`;
          erc1155NFTs.set(key, {
            contractAddress: log.address,
            tokenId: log.args.id.toString(),
          });
        }

        for (const log of erc1155BatchTransfers) {
          if (!log.args.ids || !log.address) continue;
          for (const id of log.args.ids) {
            const key = `${log.address}-${id}`;
            erc1155NFTs.set(key, {
              contractAddress: log.address,
              tokenId: id.toString(),
            });
          }
        }

        console.log("Unique ERC721 NFTs:", erc721NFTs.size);
        console.log("Unique ERC1155 NFTs:", erc1155NFTs.size);

        // Verify ownership and fetch metadata
        const allNFTs: NFT[] = [];

        // Verify ERC721 ownership
        for (const [, nft] of erc721NFTs) {
          try {
            const owner = await publicClient.readContract({
              address: nft.contractAddress as `0x${string}`,
              abi: ERC721_ABI,
              functionName: "ownerOf",
              args: [BigInt(nft.tokenId)],
            } as any);
            
            if ((owner as string).toLowerCase() !== address.toLowerCase()) {
              continue; // Not currently owned
            }

            // Fetch metadata
            let name = undefined;
            let image = undefined;
            let collectionName = undefined;

            try {
              collectionName = await publicClient.readContract({
                address: nft.contractAddress as `0x${string}`,
                abi: ERC721_ABI,
                functionName: "name",
              } as any);
            } catch (e) {
              console.log("Failed to get collection name:", e);
            }

            try {
              const tokenURI = await publicClient.readContract({
                address: nft.contractAddress as `0x${string}`,
                abi: ERC721_ABI,
                functionName: "tokenURI",
                args: [BigInt(nft.tokenId)],
              } as any);
              const metadata = await fetchMetadata(tokenURI as string);
              name = metadata?.name;
              image = metadata?.image;
            } catch (e) {
              console.log("Failed to get token metadata:", e);
            }

            allNFTs.push({
              contractAddress: nft.contractAddress,
              tokenId: nft.tokenId,
              name,
              image,
              collectionName,
              standard: "ERC721",
            });
          } catch (e) {
            console.log("Error verifying ERC721 ownership:", e);
          }
        }

        // Verify ERC1155 ownership
        for (const [, nft] of erc1155NFTs) {
          try {
            const balance = await publicClient.readContract({
              address: nft.contractAddress as `0x${string}`,
              abi: ERC1155_ABI,
              functionName: "balanceOf",
              args: [address, BigInt(nft.tokenId)],
            } as any);
            
            if (balance === 0n) {
              continue; // Not currently owned
            }

            // Fetch metadata
            let name = undefined;
            let image = undefined;

            try {
              const uri = await publicClient.readContract({
                address: nft.contractAddress as `0x${string}`,
                abi: ERC1155_ABI,
                functionName: "uri",
                args: [BigInt(nft.tokenId)],
              } as any);
              const metadata = await fetchMetadata(uri as string);
              name = metadata?.name;
              image = metadata?.image;
            } catch (e) {
              console.log("Failed to get ERC1155 metadata:", e);
            }

            allNFTs.push({
              contractAddress: nft.contractAddress,
              tokenId: nft.tokenId,
              name,
              image,
              standard: "ERC1155",
              balance: balance.toString(),
            });
          } catch (e) {
            console.log("Error verifying ERC1155 ownership:", e);
          }
        }

        console.log("Final verified NFTs:", allNFTs.length);

        if (isMounted) {
          setNfts(allNFTs);
          setLoading(false);
        }
      } catch (err) {
        console.error("Error fetching NFTs:", err);
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Failed to fetch NFTs");
          setLoading(false);
        }
      }
    }

    fetchNFTs();

    return () => {
      isMounted = false;
    };
  }, [address, publicClient]);

  return { nfts, loading, error };
}

async function fetchMetadata(uri: string): Promise<{ name?: string; image?: string } | null> {
  try {
    // Handle IPFS URIs
    let fetchUrl = uri;
    if (uri.startsWith("ipfs://")) {
      fetchUrl = uri.replace("ipfs://", "https://ipfs.io/ipfs/");
    }

    const response = await fetch(fetchUrl);
    if (!response.ok) return null;

    const metadata = await response.json();
    
    let image = metadata.image;
    if (image && image.startsWith("ipfs://")) {
      image = image.replace("ipfs://", "https://ipfs.io/ipfs/");
    }

    return {
      name: metadata.name,
      image,
    };
  } catch (e) {
    console.log("Failed to fetch metadata from", uri, e);
    return null;
  }
}
