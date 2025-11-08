import { useState, useEffect } from "react";
import { Address, createPublicClient, http } from "viem";
import { gravityChain } from "@/config/wagmi";
import { supabase } from "@/integrations/supabase/client";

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

const ERC721_TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const ERC1155_TRANSFER_SINGLE_TOPIC = '0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62';
const ERC1155_TRANSFER_BATCH_TOPIC = '0x4a39dc06d4c0dbc64b70af90fd698a233a518aa5d07e595d983b8c0526c8f7fb';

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

interface NFTMetadata {
  name: string;
  image: string;
  description?: string;
  attributes?: any[];
}

const publicClient = createPublicClient({
  chain: gravityChain,
  transport: http(),
});

/**
 * Fetch metadata from tokenURI/uri
 */
async function fetchMetadataFromURI(uri: string): Promise<NFTMetadata | null> {
  try {
    // Handle IPFS URIs
    let fetchUrl = uri;
    if (uri.startsWith("ipfs://")) {
      fetchUrl = uri.replace("ipfs://", "https://ipfs.io/ipfs/");
    }

    const response = await fetch(fetchUrl, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;

    const metadata = await response.json();
    
    // Handle IPFS images
    let image = metadata.image || "";
    if (image.startsWith("ipfs://")) {
      image = image.replace("ipfs://", "https://ipfs.io/ipfs/");
    }

    return {
      name: metadata.name || "Unnamed NFT",
      image,
      description: metadata.description,
      attributes: metadata.attributes,
    };
  } catch (error) {
    console.warn("Failed to fetch metadata from URI:", error);
    return null;
  }
}

/**
 * Get token IDs owned by wallet for a specific contract
 */
async function getOwnedTokenIds(
  contractAddress: Address,
  walletAddress: Address,
  isERC1155: boolean
): Promise<Set<bigint>> {
  const tokenIds = new Set<bigint>();

  try {
    console.log(`  📡 Scanning ${contractAddress} for tokens...`);
    
    // Scan last 50k blocks for Transfer events (increased range)
    const latest = await publicClient.getBlockNumber();
    const scanRange = 50000n;
    const chunkSize = 2000n;
    const fromBlock = latest > scanRange ? latest - scanRange : 0n;

    console.log(`  📊 Scanning blocks ${fromBlock} to ${latest}`);

    for (let start = fromBlock; start <= latest; start += chunkSize) {
      const end = start + chunkSize - 1n > latest ? latest : start + chunkSize - 1n;

      if (isERC1155) {
        // ERC1155 TransferSingle events
        const logs = await publicClient.getLogs({
          address: contractAddress,
          event: {
            type: 'event',
            name: 'TransferSingle',
            inputs: [
              { type: 'address', indexed: true, name: 'operator' },
              { type: 'address', indexed: true, name: 'from' },
              { type: 'address', indexed: true, name: 'to' },
              { type: 'uint256', indexed: false, name: 'id' },
              { type: 'uint256', indexed: false, name: 'value' }
            ]
          },
          args: {
            to: walletAddress
          },
          fromBlock: start,
          toBlock: end,
        });

        console.log(`    Found ${logs.length} ERC1155 TransferSingle events in blocks ${start}-${end}`);
        for (const log of logs) {
          if (log.args.id) {
            tokenIds.add(log.args.id);
          }
        }

        // ERC1155 TransferBatch events
        const batchLogs = await publicClient.getLogs({
          address: contractAddress,
          event: {
            type: 'event',
            name: 'TransferBatch',
            inputs: [
              { type: 'address', indexed: true, name: 'operator' },
              { type: 'address', indexed: true, name: 'from' },
              { type: 'address', indexed: true, name: 'to' },
              { type: 'uint256[]', indexed: false, name: 'ids' },
              { type: 'uint256[]', indexed: false, name: 'values' }
            ]
          },
          args: {
            to: walletAddress
          },
          fromBlock: start,
          toBlock: end,
        });

        console.log(`    Found ${batchLogs.length} ERC1155 TransferBatch events in blocks ${start}-${end}`);
        for (const log of batchLogs) {
          if (log.args.ids) {
            for (const id of log.args.ids) {
              tokenIds.add(id);
            }
          }
        }
      } else {
        // ERC721 Transfer events
        const logs = await publicClient.getLogs({
          address: contractAddress,
          event: {
            type: 'event',
            name: 'Transfer',
            inputs: [
              { type: 'address', indexed: true, name: 'from' },
              { type: 'address', indexed: true, name: 'to' },
              { type: 'uint256', indexed: true, name: 'tokenId' }
            ]
          },
          args: {
            to: walletAddress
          },
          fromBlock: start,
          toBlock: end,
        });

        console.log(`    Found ${logs.length} ERC721 Transfer events in blocks ${start}-${end}`);
        for (const log of logs) {
          if (log.args.tokenId) {
            tokenIds.add(log.args.tokenId);
          }
        }
      }

      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    console.log(`  ✅ Found ${tokenIds.size} potential token IDs (will verify ownership)`);
  } catch (error) {
    console.error(`  ❌ Error fetching token IDs for ${contractAddress}:`, error);
  }

  return tokenIds;
}

/**
 * Verify ownership and get balance for token
 */
async function verifyOwnership(
  contractAddress: Address,
  tokenId: bigint,
  walletAddress: Address,
  isERC1155: boolean
): Promise<{ owned: boolean; balance?: bigint }> {
  try {
    if (isERC1155) {
      const balance = await publicClient.readContract({
        address: contractAddress,
        abi: ERC1155_ABI,
        functionName: 'balanceOf',
        args: [walletAddress, tokenId],
      } as any) as bigint;

      const owned = balance > 0n;
      console.log(`    🔍 Token #${tokenId} balance: ${balance} (owned: ${owned})`);
      return { owned, balance };
    } else {
      const owner = await publicClient.readContract({
        address: contractAddress,
        abi: ERC721_ABI,
        functionName: 'ownerOf',
        args: [tokenId],
      } as any) as Address;

      const owned = owner.toLowerCase() === walletAddress.toLowerCase();
      console.log(`    🔍 Token #${tokenId} owner: ${owner} (owned by us: ${owned})`);
      return { owned };
    }
  } catch (error) {
    console.log(`    ❌ Token #${tokenId} ownership check failed:`, error);
    return { owned: false };
  }
}

/**
 * Hook to fetch NFTs from public_contracts table
 */
export function usePublicContractsNFTs(walletAddress: Address | undefined) {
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

    async function fetchNFTs() {
      setLoading(true);
      setError(null);
      setProgress({ current: 0, total: 0 });

      try {
        console.log("🔍 Fetching collections from public_contracts table...");

        // Fetch all contract addresses from public_contracts
        const { data: contracts, error: dbError } = await supabase
          .from("public_contracts")
          .select("contract_address, contract_type, metadata");

        if (dbError) {
          throw new Error(`Database error: ${dbError.message}`);
        }

        if (!contracts || contracts.length === 0) {
          console.log("⚠️  No contracts found in public_contracts table");
          console.log("💡 TIP: Click 'Scan My Wallet' button to discover and index your NFT collections");
          setNfts([]);
          setLoading(false);
          setError("No NFT collections indexed yet. Please scan your wallet first.");
          return;
        }

        console.log(`✅ Found ${contracts.length} contracts in database`);
        setProgress({ current: 0, total: contracts.length });

        const allNFTs: NFT[] = [];
        let processed = 0;

        for (const contract of contracts) {
          if (isCancelled) break;

          try {
            const contractAddress = contract.contract_address as Address;
            const isERC1155 = contract.contract_type === "ERC1155";

            console.log(`\n🔎 Processing contract: ${contractAddress} (${contract.contract_type})`);

            // Get collection name
            let collectionName = "Unknown Collection";
            try {
              if (!isERC1155) {
                collectionName = await publicClient.readContract({
                  address: contractAddress,
                  abi: ERC721_ABI,
                  functionName: 'name'
                } as any) as string;
                console.log(`  📛 Collection name: ${collectionName}`);
              } else {
                const metadata = contract.metadata as any;
                collectionName = metadata?.name || "ERC1155 Collection";
                console.log(`  📛 Collection name: ${collectionName} (from metadata)`);
              }
            } catch {
              collectionName = `Collection ${contractAddress.slice(0, 6)}...`;
              console.log(`  ⚠️  Could not fetch collection name, using: ${collectionName}`);
            }

            // Get token IDs owned by this wallet
            const tokenIds = await getOwnedTokenIds(
              contractAddress,
              walletAddress,
              isERC1155
            );

            console.log(`  ✅ Found ${tokenIds.size} tokens in ${collectionName} for wallet`);

            if (tokenIds.size === 0) {
              console.log(`  ⏭️  Skipping contract (no tokens found)`);
              processed++;
              setProgress({ current: processed, total: contracts.length });
              continue;
            }

            // Fetch metadata for each owned token
            for (const tokenId of tokenIds) {
              if (isCancelled) break;

              console.log(`  🔍 Checking ownership of token #${tokenId}...`);

              // Verify ownership
              const { owned, balance } = await verifyOwnership(
                contractAddress,
                tokenId,
                walletAddress,
                isERC1155
              );

              if (!owned) {
                console.log(`  ⏭️  Token #${tokenId} not owned, skipping`);
                continue;
              }

              try {
                let metadata: NFTMetadata | null = null;

                console.log(`  📥 Fetching metadata for token #${tokenId}...`);

                // Get token URI
                if (isERC1155) {
                  const uri = await publicClient.readContract({
                    address: contractAddress,
                    abi: ERC1155_ABI,
                    functionName: 'uri',
                    args: [tokenId]
                  } as any) as string;
                  console.log(`    URI: ${uri}`);
                  metadata = await fetchMetadataFromURI(uri);
                } else {
                  const uri = await publicClient.readContract({
                    address: contractAddress,
                    abi: ERC721_ABI,
                    functionName: 'tokenURI',
                    args: [tokenId]
                  } as any) as string;
                  console.log(`    URI: ${uri}`);
                  metadata = await fetchMetadataFromURI(uri);
                }

                console.log(`  ✅ Added NFT: ${metadata?.name || `Token #${tokenId}`}`);

                allNFTs.push({
                  contractAddress,
                  tokenId: tokenId.toString(),
                  name: metadata?.name || `Token #${tokenId}`,
                  image: metadata?.image || "",
                  description: metadata?.description,
                  attributes: metadata?.attributes,
                  collectionName,
                  standard: isERC1155 ? "ERC1155" : "ERC721",
                  balance: balance?.toString(),
                });

                // Update UI every 3 NFTs
                if (allNFTs.length % 3 === 0) {
                  setNfts([...allNFTs]);
                }
              } catch (error) {
                console.warn(
                  `Failed to fetch metadata for ${contractAddress} #${tokenId}:`,
                  error
                );
              }
            }
          } catch (error) {
            console.warn(`Failed to process contract ${contract.contract_address}:`, error);
          }

          processed++;
          setProgress({ current: processed, total: contracts.length });
        }

        if (!isCancelled) {
          setNfts(allNFTs);
          console.log(`✅ Successfully loaded ${allNFTs.length} NFTs`);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error("Error fetching NFTs:", err);
          setError(err instanceof Error ? err.message : "Failed to fetch NFTs");
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    }

    fetchNFTs();

    return () => {
      isCancelled = true;
    };
  }, [walletAddress]);

  return { nfts, loading, error, progress };
}
