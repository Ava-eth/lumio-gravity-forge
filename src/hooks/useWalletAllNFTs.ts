import { useState, useEffect } from "react";
import { usePublicClient } from "wagmi";
import { parseAbiItem } from "viem";
import { resolveUrl } from "@/lib/ipfs-resolver";

const DEBUG = import.meta.env.DEV && false;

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
  {
    inputs: [{ name: "owner", type: "address" }],
    name: "balanceOf",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "owner", type: "address" }, { name: "index", type: "uint256" }],
    name: "tokenOfOwnerByIndex",
    outputs: [{ name: "", type: "uint256" }],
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

// Known Gravity NFT contracts that users commonly hold
// Add more as discovered
const KNOWN_GRAVITY_CONTRACTS: `0x${string}`[] = [
  // Galxe NFT Collections (most popular)
  '0xcbe29f1a6685a90f68552988898baebb59ea4374', // Galxe - OAT (3.9M NFTs, 513K holders)
  '0xf6b77432899d5c9c988c46742b2af9eb34352be3', // Galxe Web3 Score (500K NFTs)
  '0x7b64d4cc248fd06b95899a9b74c3ec27cb2d94c0', // Galxe - Horizons (22K NFTs)
  '0xca87f1f30fe4636b885401b301256cccf5912516', // Galxe - Genesis of Gravity Stargate Finance (66K NFTs)
  '0x509badc4abe2d2e442d5c258123b55c7fc27481d', // Galxe - Genesis of Gravity Jumper (6K NFTs)
  '0xfeeac5b657ad731d90d13dcd8f300607e6314433', // Galxe - Mission Web 3 (5.8K NFTs)
  '0xf61e4ccc7220073e197a4d75dd96f9c9ea23ee32', // Galxe Art Campaign: Diaspora Dreamscape #8 (3.3K NFTs)
  '0xefd9010fc626fc47fc8f291dcda7b2f486a59d6d', // Galxe - Genesis of Gravity Aspect Build Key (1.7K NFTs)
  
  // Other Popular Collections
  '0x474e8e9f3ca66ebd6338f70482a32f212d27efba', // The HI's
  '0x7a6d4b0fdc6613f419233fd8a2181fd56700bc3e', // Lumio
  '0x0db8e3fce764f45e828ef9eb47ac76d6b456a214', // Lumio Collection
  '0x4fa716c2bf5eb2ed2464f5cde11cee9ebf77f694', // Number
  '0x529e680ed9042765d1d3b306934193b7c6e8a924', // fresh collection
  '0x74316de712d9db0eb8c2f247ff7689154def6c7b', // The Shard Awakening Begins...
  '0x46874edd92d5a33216fe2e151759ead76ff43747', // NomisScore (6.4K NFTs)
  '0xed4ee325b1bbf7d7dd3fcf13ab2a61dfdbb71050', // Payment Id by SPACE ID (3K NFTs)
  '0xafa5f9313f1f2b599173f24807a882f498be118c', // Merkly Hyperlane NFT (1.9K NFTs)
  '0x00000000001594c61dd8a6804da9ab58ed2483ce', // NFTs2Me Owners (1.1K NFTs)
];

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
        DEBUG && console.log("Fetching NFT transfers for", address);
        DEBUG && console.log("Current block:", currentBlock.toString());
        
        const allNFTs: NFT[] = [];

        // STEP 1: Check known Gravity contracts first (for old NFTs like Galxe)
        DEBUG && console.log("Step 1: Checking", KNOWN_GRAVITY_CONTRACTS.length, "known contracts...");
        
        for (const contractAddress of KNOWN_GRAVITY_CONTRACTS) {
          try {
            // Check balance
            const balance = await publicClient.readContract({
              address: contractAddress,
              abi: ERC721_ABI,
              functionName: "balanceOf",
              args: [address],
            } as any);
            
            if ((balance as bigint) > 0n) {
              DEBUG && console.log(`Found ${(balance as bigint).toString()} NFTs in`, contractAddress);
              
              // Get collection name
              let collectionName = undefined;
              try {
                collectionName = await publicClient.readContract({
                  address: contractAddress,
                  abi: ERC721_ABI,
                  functionName: "name",
                } as any);
              } catch (e) {
                DEBUG && console.log("Failed to get collection name");
              }
              
              // Try to get token IDs using tokenOfOwnerByIndex (ERC721Enumerable)
              const tokenIds: bigint[] = [];
              for (let i = 0; i < Number(balance as bigint) && i < 50; i++) { // Limit to 50 tokens per collection
                try {
                  const tokenId = await publicClient.readContract({
                    address: contractAddress,
                    abi: ERC721_ABI,
                    functionName: "tokenOfOwnerByIndex",
                    args: [address, BigInt(i)],
                  } as any);
                  tokenIds.push(tokenId as bigint);
                } catch (e) {
                  // Contract might not support ERC721Enumerable, break
                  break;
                }
              }
              
              // If we got token IDs, fetch metadata for each
              if (tokenIds.length > 0) {
                for (const tokenId of tokenIds) {
                  let name = undefined;
                  let image = undefined;
                  
                  try {
                    const tokenURI = await publicClient.readContract({
                      address: contractAddress,
                      abi: ERC721_ABI,
                      functionName: "tokenURI",
                      args: [tokenId],
                    } as any);
                    const metadata = await fetchMetadata(tokenURI as string);
                    name = metadata?.name;
                    image = metadata?.image;
                  } catch (e) {
                    DEBUG && console.log("Failed to get metadata for token", tokenId.toString());
                  }
                  
                  allNFTs.push({
                    contractAddress,
                    tokenId: tokenId.toString(),
                    name,
                    image,
                    collectionName,
                    standard: "ERC721",
                  });
                }
              } else {
                // Couldn't enumerate, just show we have some NFTs
                allNFTs.push({
                  contractAddress,
                  tokenId: "0", // Placeholder
                  name: `${collectionName || "NFT"} (${(balance as bigint).toString()} owned)`,
                  collectionName,
                  standard: "ERC721",
                });
              }
            }
          } catch (e) {
            DEBUG && console.log("Error checking contract", contractAddress, ":", e);
          }
        }

        DEBUG && console.log("Found", allNFTs.length, "NFTs from known contracts");

        // STEP 2: Scan recent blocks for new/unknown NFTs
        DEBUG && console.log("Step 2: Scanning recent blocks for additional NFTs...");
        
        // Scan from a reasonable starting point
        let fromBlock = 0n;
        
        DEBUG && console.log("Scanning from block", fromBlock.toString());

        // Fetch ERC721 transfers TO this address
        DEBUG && console.log("Querying ERC721 Transfer events...");
        const erc721Transfers = await publicClient.getLogs({
          event: ERC721_TRANSFER_EVENT,
          args: { to: address },
          fromBlock,
          toBlock: currentBlock,
        }).catch((err) => {
          DEBUG && console.log("Error fetching ERC721 transfers:", err.message);
          // If scanning from 0 fails, try last 2M blocks
          DEBUG && console.log("Retrying with smaller block range...");
          return publicClient.getLogs({
            event: ERC721_TRANSFER_EVENT,
            args: { to: address },
            fromBlock: currentBlock > 2000000n ? currentBlock - 2000000n : 0n,
            toBlock: currentBlock,
          });
        });

        DEBUG && console.log("Found ERC721 transfers:", erc721Transfers.length);

        // Fetch ERC1155 TransferSingle TO this address
        DEBUG && console.log("Querying ERC1155 TransferSingle events...");
        const erc1155SingleTransfers = await publicClient.getLogs({
          event: ERC1155_TRANSFER_SINGLE_EVENT,
          args: { to: address },
          fromBlock,
          toBlock: currentBlock,
        }).catch((err) => {
          DEBUG && console.log("Error fetching ERC1155 single transfers:", err.message);
          return [];
        });

        DEBUG && console.log("Found ERC1155 single transfers:", erc1155SingleTransfers.length);

        // Fetch ERC1155 TransferBatch TO this address
        DEBUG && console.log("Querying ERC1155 TransferBatch events...");
        const erc1155BatchTransfers = await publicClient.getLogs({
          event: ERC1155_TRANSFER_BATCH_EVENT,
          args: { to: address },
          fromBlock,
          toBlock: currentBlock,
        }).catch((err) => {
          DEBUG && console.log("Error fetching ERC1155 batch transfers:", err.message);
          return [];
        });

        DEBUG && console.log("Found ERC1155 batch transfers:", erc1155BatchTransfers.length);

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

        DEBUG && console.log("Unique ERC721 NFTs:", erc721NFTs.size);
        DEBUG && console.log("Unique ERC1155 NFTs:", erc1155NFTs.size);

        // Verify ownership and fetch metadata for recently transferred NFTs
        // Merge with allNFTs from known contracts (avoiding duplicates)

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
              DEBUG && console.log("Failed to get collection name:", e);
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
              DEBUG && console.log("Failed to get token metadata:", e);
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
            DEBUG && console.log("Error verifying ERC721 ownership:", e);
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
              DEBUG && console.log("Failed to get ERC1155 metadata:", e);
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
            DEBUG && console.log("Error verifying ERC1155 ownership:", e);
          }
        }

        DEBUG && console.log("Final verified NFTs:", allNFTs.length);

        if (isMounted) {
          setNfts(allNFTs);
          setLoading(false);
        }
      } catch (err) {
        DEBUG && console.error("Error fetching NFTs:", err);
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
    DEBUG && console.log("Failed to fetch metadata from", uri, e);
    return null;
  }
}
