import { useState, useEffect, useCallback } from "react";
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

interface PaginatedResult {
  nfts: NFT[];
  hasMore: boolean;
  totalDiscovered: number;
  loading: boolean;
  error: string | null;
  loadNextPage: () => void;
  currentPage: number;
}

const ERC721_TRANSFER_EVENT = parseAbiItem(
  "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)"
);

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

// Known Gravity NFT contracts
const KNOWN_GRAVITY_CONTRACTS: `0x${string}`[] = [
  '0xcbe29f1a6685a90f68552988898baebb59ea4374', // Galxe - OAT
  '0xf6b77432899d5c9c988c46742b2af9eb34352be3', // Galxe Web3 Score
  '0x7b64d4cc248fd06b95899a9b74c3ec27cb2d94c0', // Galxe - Horizons
  '0xca87f1f30fe4636b885401b301256cccf5912516', // Galxe - Stargate
  '0x509badc4abe2d2e442d5c258123b55c7fc27481d', // Galxe - Jumper
  '0xfeeac5b657ad731d90d13dcd8f300607e6314433', // Galxe - Mission Web 3
  '0xf61e4ccc7220073e197a4d75dd96f9c9ea23ee32', // Galxe Art Campaign
  '0xefd9010fc626fc47fc8f291dcda7b2f486a59d6d', // Galxe - Aspect Key
  '0x474e8e9f3ca66ebd6338f70482a32f212d27efba', // The HI's
  '0x7a6d4b0fdc6613f419233fd8a2181fd56700bc3e', // Lumio
  '0x0db8e3fce764f45e828ef9eb47ac76d6b456a214', // Lumio Collection
  '0x4fa716c2bf5eb2ed2464f5cde11cee9ebf77f694', // Number
  '0x529e680ed9042765d1d3b306934193b7c6e8a924', // fresh collection
  '0x74316de712d9db0eb8c2f247ff7689154def6c7b', // The Shard
  '0x46874edd92d5a33216fe2e151759ead76ff43747', // NomisScore
  '0xed4ee325b1bbf7d7dd3fcf13ab2a61dfdbb71050', // Payment ID
  '0xafa5f9313f1f2b599173f24807a882f498be118c', // Merkly
  '0x00000000001594c61dd8a6804da9ab58ed2483ce', // NFTs2Me Owners
];

const ITEMS_PER_PAGE = 12;

async function fetchMetadata(uri: string): Promise<{ name?: string; image?: string } | null> {
  try {
    if (uri.startsWith("ipfs://")) {
      uri = uri.replace("ipfs://", "https://ipfs.io/ipfs/");
    }
    const response = await fetch(uri);
    if (!response.ok) return null;
    const data = await response.json();
    let image = data.image;
    if (image && image.startsWith("ipfs://")) {
      image = image.replace("ipfs://", "https://ipfs.io/ipfs/");
    }
    return { name: data.name, image };
  } catch (error) {
    return null;
  }
}

export function useWalletNFTsPaginated(address: `0x${string}` | undefined): PaginatedResult {
  const [allDiscoveredNFTs, setAllDiscoveredNFTs] = useState<NFT[]>([]);
  const [displayedNFTs, setDisplayedNFTs] = useState<NFT[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contractsChecked, setContractsChecked] = useState(0);
  const publicClient = usePublicClient();

  // Discover all NFTs in background (one-time)
  useEffect(() => {
    if (!address || !publicClient || initialLoadDone) {
      return;
    }

    let isMounted = true;

    async function discoverNFTs() {
      if (!address || !publicClient) return;

      console.log("🔍 Starting background NFT discovery for", address);
      const discovered: NFT[] = [];

      // Check known contracts one by one
      for (let i = 0; i < KNOWN_GRAVITY_CONTRACTS.length; i++) {
        if (!isMounted) break;
        
        const contractAddress = KNOWN_GRAVITY_CONTRACTS[i];
        
        try {
          const balance = await publicClient.readContract({
            address: contractAddress,
            abi: ERC721_ABI,
            functionName: "balanceOf",
            args: [address],
          } as any);
          
          if ((balance as bigint) > 0n) {
            console.log(`✅ Found ${(balance as bigint).toString()} NFTs in contract ${i + 1}/${KNOWN_GRAVITY_CONTRACTS.length}`);
            
            let collectionName = undefined;
            try {
              collectionName = await publicClient.readContract({
                address: contractAddress,
                abi: ERC721_ABI,
                functionName: "name",
              } as any);
            } catch (e) {
              // Ignore
            }
            
            // Try to get token IDs
            const tokenIds: bigint[] = [];
            for (let j = 0; j < Number(balance as bigint) && j < 50; j++) {
              try {
                const tokenId = await publicClient.readContract({
                  address: contractAddress,
                  abi: ERC721_ABI,
                  functionName: "tokenOfOwnerByIndex",
                  args: [address, BigInt(j)],
                } as any);
                tokenIds.push(tokenId as bigint);
              } catch (e) {
                break;
              }
            }
            
            // Add NFTs
            if (tokenIds.length > 0) {
              for (const tokenId of tokenIds) {
                discovered.push({
                  contractAddress,
                  tokenId: tokenId.toString(),
                  collectionName: collectionName as string,
                  standard: "ERC721",
                });
              }
            } else {
              // If can't enumerate, just show we have some
              discovered.push({
                contractAddress,
                tokenId: "0",
                collectionName: collectionName as string,
                standard: "ERC721",
                balance: (balance as bigint).toString(),
              });
            }
          }
        } catch (err) {
          console.log(`❌ Error checking contract ${i + 1}:`, err);
        }
        
        setContractsChecked(i + 1);
      }

      if (isMounted) {
        console.log(`🎉 Discovery complete! Found ${discovered.length} NFTs total`);
        setAllDiscoveredNFTs(discovered);
        setInitialLoadDone(true);
      }
    }

    discoverNFTs();

    return () => {
      isMounted = false;
    };
  }, [address, publicClient, initialLoadDone]);

  // Load metadata for current page
  const loadCurrentPage = useCallback(async () => {
    if (!publicClient || allDiscoveredNFTs.length === 0) return;

    setLoading(true);
    setError(null);

    try {
      const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
      const endIndex = startIndex + ITEMS_PER_PAGE;
      const pageNFTs = allDiscoveredNFTs.slice(startIndex, endIndex);

      console.log(`📄 Loading page ${currentPage}: NFTs ${startIndex + 1}-${Math.min(endIndex, allDiscoveredNFTs.length)}`);

      // Fetch metadata for this page only
      const nftsWithMetadata = await Promise.all(
        pageNFTs.map(async (nft) => {
          // Skip if we already have metadata
          if (nft.name || nft.image) return nft;

          try {
            const tokenURI = await publicClient.readContract({
              address: nft.contractAddress as `0x${string}`,
              abi: ERC721_ABI,
              functionName: "tokenURI",
              args: [BigInt(nft.tokenId)],
            } as any);

            const metadata = await fetchMetadata(tokenURI as string);
            
            return {
              ...nft,
              name: metadata?.name,
              image: metadata?.image,
            };
          } catch (err) {
            return nft; // Return without metadata
          }
        })
      );

      setDisplayedNFTs(nftsWithMetadata);
      console.log(`✅ Page ${currentPage} loaded with ${nftsWithMetadata.length} NFTs`);
    } catch (err: any) {
      console.error("Error loading page:", err);
      setError(err.message || "Failed to load NFT metadata");
    } finally {
      setLoading(false);
    }
  }, [publicClient, allDiscoveredNFTs, currentPage]);

  // Load page when it changes
  useEffect(() => {
    if (initialLoadDone && allDiscoveredNFTs.length > 0) {
      loadCurrentPage();
    }
  }, [currentPage, initialLoadDone, allDiscoveredNFTs, loadCurrentPage]);

  const loadNextPage = useCallback(() => {
    const totalPages = Math.ceil(allDiscoveredNFTs.length / ITEMS_PER_PAGE);
    if (currentPage < totalPages) {
      setCurrentPage(prev => prev + 1);
    }
  }, [currentPage, allDiscoveredNFTs.length]);

  const hasMore = currentPage < Math.ceil(allDiscoveredNFTs.length / ITEMS_PER_PAGE);

  // Show progress during initial discovery
  const isDiscovering = !initialLoadDone && contractsChecked < KNOWN_GRAVITY_CONTRACTS.length;

  return {
    nfts: displayedNFTs,
    hasMore,
    totalDiscovered: allDiscoveredNFTs.length,
    loading: loading || isDiscovering,
    error,
    loadNextPage,
    currentPage,
  };
}
