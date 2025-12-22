import { useState, useEffect } from 'react'
import { usePublicClient, useReadContract } from 'wagmi'
import { 
  MARKETPLACE_CONTRACT_ADDRESS, 
  MARKETPLACE_ABI, 
  MARKETPLACE_V1_CONTRACT_ADDRESS,
  MARKETPLACE_V1_ABI,
  NFT_COLLECTION_FACTORY_CONFIG, 
  NFT_COLLECTION_ABI 
} from '@/config/contracts'
import { resolveUrl } from '@/lib/ipfs-resolver';

const DEBUG = import.meta.env.DEV && false;

export interface MarketplaceListing {
  collection: string
  tokenId: bigint
  seller: string
  price: bigint
  isPrivate: boolean
  allowedBuyer: string
  marketplace: 'v1' | 'v2' // Track which marketplace
  metadata?: {
    name: string
    description: string
    image: string
    attributes: any[]
  }
}

// V2 Marketplace Auction struct - no private auctions in V2
export interface MarketplaceAuction {
  collection: string
  tokenId: bigint
  seller: string
  startingPrice: bigint  // V2 renamed from minBid
  highestBid: bigint
  highestBidder: string
  endTime: bigint
  metadata?: {
    name: string
    description: string
    image: string
    attributes: any[]
  }
}

/**
 * Hook to fetch ALL marketplace listings and auctions across all collections
 * This is for the global marketplace/explore view
 */
export const useAllMarketplaceListings = () => {
  const [listings, setListings] = useState<MarketplaceListing[]>([])
  const [auctions, setAuctions] = useState<MarketplaceAuction[]>([])
  const [loading, setLoading] = useState(true)
  const publicClient = usePublicClient()

  // Get all collections from factory
  const { data: collections } = useReadContract({
    address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
    functionName: 'getDeployedCollections',
  })

  useEffect(() => {
    const fetchAllListingsAndAuctions = async () => {
      DEBUG && console.log('🌍 Fetching ALL marketplace listings and auctions across collections')
      
      if (!collections || !(collections as string[]).length || !publicClient) {
        DEBUG && console.log('❌ Missing requirements for marketplace listings')
        setLoading(false)
        return
      }

      setLoading(true)
      const allListings: MarketplaceListing[] = []
      const allAuctions: MarketplaceAuction[] = []

      try {
        for (const collection of collections as string[]) {
          // Get token counter
          let tokenCounter = 0n
          try {
            // @ts-ignore
            const result = await publicClient.readContract({
              address: collection as `0x${string}`,
              abi: NFT_COLLECTION_ABI,
              functionName: 'tokenCounter',
            })
            tokenCounter = result as bigint
          } catch (err) {
            continue
          }

          // Check each token for active listing
          for (let tokenId = 0n; tokenId < tokenCounter; tokenId++) {
            try {
              // Verify NFT is in marketplace escrow (V1 or V2)
              // @ts-ignore
              const nftOwner = await publicClient.readContract({
                address: collection as `0x${string}`,
                abi: NFT_COLLECTION_ABI,
                functionName: 'ownerOf',
                args: [tokenId],
              }) as string

              const isV1Marketplace = nftOwner.toLowerCase() === MARKETPLACE_V1_CONTRACT_ADDRESS.toLowerCase()
              const isV2Marketplace = nftOwner.toLowerCase() === MARKETPLACE_CONTRACT_ADDRESS.toLowerCase()
              
              if (!isV1Marketplace && !isV2Marketplace) {
                continue
              }

              const marketplaceAddress = isV1Marketplace ? MARKETPLACE_V1_CONTRACT_ADDRESS : MARKETPLACE_CONTRACT_ADDRESS
              const marketplaceVersion = isV1Marketplace ? 'v1' : 'v2'

              // Check listing on appropriate marketplace contract
              // @ts-ignore
              const listingData = await publicClient.readContract({
                address: marketplaceAddress as `0x${string}`,
                abi: [
                  {
                    inputs: [
                      { name: "", type: "address" },
                      { name: "", type: "uint256" }
                    ],
                    name: "listings",
                    outputs: [
                      { name: "collection", type: "address" },
                      { name: "tokenId", type: "uint256" },
                      { name: "seller", type: "address" },
                      { name: "price", type: "uint256" },
                      { name: "active", type: "bool" },
                      { name: "isPrivate", type: "bool" },
                      { name: "allowedBuyer", type: "address" }
                    ],
                    stateMutability: "view",
                    type: "function"
                  }
                ],
                functionName: 'listings',
                args: [collection as `0x${string}`, tokenId],
              })

              const [, , seller, price, active, isPrivate, allowedBuyer] = listingData as readonly [string, bigint, string, bigint, boolean, boolean, string]

              // Fetch metadata once (for both listing and auction)
              let metadata = undefined
              try {
                // @ts-ignore
                const tokenURIResult = await publicClient.readContract({
                  address: collection as `0x${string}`,
                  abi: NFT_COLLECTION_ABI,
                  functionName: 'tokenURI',
                  args: [tokenId],
                })
                let tokenURI = tokenURIResult as string
                
                const metadataUrl = resolveUrl(tokenURI) || tokenURI;

                // Try fetching metadata, with fallback for .json extension
                let response = await fetch(metadataUrl)
                
                // If 404, try appending .json
                if (response.status === 404 && !metadataUrl.endsWith('.json')) {
                  DEBUG && console.log(`404 for ${metadataUrl}, trying with .json extension`)
                  response = await fetch(`${metadataUrl}.json`)
                }
                
                if (!response.ok) {
                  throw new Error(`Failed to fetch metadata: ${response.status}`)
                }
                
                metadata = await response.json()

                if (metadata.image) {
                  metadata.image = resolveUrl(metadata.image) || metadata.image;
                }
              } catch (metaErr) {
                DEBUG && console.error(`Failed to fetch metadata for ${collection}/${tokenId}:`, metaErr)
              }

              // Add to listings if active
              if (active) {
                allListings.push({
                  collection,
                  tokenId,
                  seller,
                  price,
                  isPrivate,
                  allowedBuyer,
                  marketplace: marketplaceVersion,
                  metadata,
                })
              }

              // Check auction independently (NFT can be in auction without active listing)
              // Note: V1 marketplace doesn't have auctions - only check V2
              if (!isV1Marketplace) {
                try {
                  // V2 Auction struct: [collection, tokenId, seller, startingPrice, highestBid, highestBidder, endTime, active]
                  // @ts-ignore
                  const auctionData = await publicClient.readContract({
                    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                    abi: MARKETPLACE_ABI,
                    functionName: 'auctions',
                    args: [collection as `0x${string}`, tokenId],
                  })

                  const [, , auctionSeller, startingPrice, highestBid, highestBidder, endTime, auctionActive] = auctionData as readonly [string, bigint, string, bigint, bigint, string, bigint, boolean]

                  if (auctionActive) {
                    allAuctions.push({
                      collection,
                      tokenId,
                      seller: auctionSeller,
                      startingPrice,
                      highestBid,
                      highestBidder,
                      endTime,
                      metadata,
                    })
                  }
                } catch (auctionErr) {
                  // Auction doesn't exist or error, continue
                }
              }
            } catch (err) {
              DEBUG && console.error(`Error checking token ${tokenId} in ${collection}:`, err)
              continue
            }
          }
        }

        DEBUG && console.log(`✅ Found ${allListings.length} listings and ${allAuctions.length} auctions`)
        setListings(allListings)
        setAuctions(allAuctions)
      } catch (error) {
        DEBUG && console.error('❌ Error fetching marketplace data:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchAllListingsAndAuctions()
  }, [collections, publicClient])

  return {
    listings,
    auctions,
    loading,
    totalListings: listings.length,
    totalAuctions: auctions.length,
  }
}
