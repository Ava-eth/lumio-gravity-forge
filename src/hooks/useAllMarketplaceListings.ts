import { useState, useEffect } from 'react'
import { usePublicClient, useReadContract } from 'wagmi'
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI, NFT_COLLECTION_FACTORY_CONFIG, NFT_COLLECTION_ABI } from '@/config/contracts'

export interface MarketplaceListing {
  collection: string
  tokenId: bigint
  seller: string
  price: bigint
  isPrivate: boolean
  allowedBuyer: string
  metadata?: {
    name: string
    description: string
    image: string
    attributes: any[]
  }
}

export interface MarketplaceAuction {
  collection: string
  tokenId: bigint
  seller: string
  minBid: bigint
  highestBid: bigint
  highestBidder: string
  endTime: bigint
  isPrivate: boolean
  allowedBidder: string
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
      console.log('🌍 Fetching ALL marketplace listings and auctions across collections')
      
      if (!collections || !(collections as string[]).length || !publicClient) {
        console.log('❌ Missing requirements for marketplace listings')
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
              // Verify NFT is in marketplace escrow
              // @ts-ignore
              const nftOwner = await publicClient.readContract({
                address: collection as `0x${string}`,
                abi: NFT_COLLECTION_ABI,
                functionName: 'ownerOf',
                args: [tokenId],
              }) as string

              if (!nftOwner || nftOwner.toLowerCase() !== MARKETPLACE_CONTRACT_ADDRESS.toLowerCase()) {
                continue
              }

              // Check listing on marketplace contract
              // @ts-ignore
              const listingData = await publicClient.readContract({
                address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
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
                
                if (tokenURI.startsWith('ipfs://')) {
                  tokenURI = tokenURI.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/')
                }

                // Try fetching metadata, with fallback for .json extension
                let response = await fetch(tokenURI)
                
                // If 404, try appending .json
                if (response.status === 404 && !tokenURI.endsWith('.json')) {
                  console.log(`404 for ${tokenURI}, trying with .json extension`)
                  response = await fetch(`${tokenURI}.json`)
                }
                
                if (!response.ok) {
                  throw new Error(`Failed to fetch metadata: ${response.status}`)
                }
                
                metadata = await response.json()

                if (metadata.image?.startsWith('ipfs://')) {
                  metadata.image = metadata.image.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/')
                }
              } catch (metaErr) {
                console.error(`Failed to fetch metadata for ${collection}/${tokenId}:`, metaErr)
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
                  metadata,
                })
              }

              // Check auction independently (NFT can be in auction without active listing)
              try {
                // @ts-ignore
                const auctionData = await publicClient.readContract({
                  address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                  abi: MARKETPLACE_ABI,
                  functionName: 'auctions',
                  args: [collection as `0x${string}`, tokenId],
                })

                const [, , auctionSeller, minBid, highestBid, highestBidder, endTime, auctionActive, auctionIsPrivate, allowedBidder] = auctionData as readonly [string, bigint, string, bigint, bigint, string, bigint, boolean, boolean, string]

                if (auctionActive) {
                  allAuctions.push({
                    collection,
                    tokenId,
                    seller: auctionSeller,
                    minBid,
                    highestBid,
                    highestBidder,
                    endTime,
                    isPrivate: auctionIsPrivate,
                    allowedBidder,
                    metadata,
                  })
                }
              } catch (auctionErr) {
                // Auction doesn't exist or error, continue
              }
            } catch (err) {
              console.error(`Error checking token ${tokenId} in ${collection}:`, err)
              continue
            }
          }
        }

        console.log(`✅ Found ${allListings.length} listings and ${allAuctions.length} auctions`)
        setListings(allListings)
        setAuctions(allAuctions)
      } catch (error) {
        console.error('❌ Error fetching marketplace data:', error)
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
