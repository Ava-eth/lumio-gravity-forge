import { useState, useEffect } from 'react'
import { usePublicClient, useReadContract } from 'wagmi'
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI, NFT_COLLECTION_FACTORY_CONFIG, NFT_COLLECTION_ABI } from '@/config/contracts'

export interface UserListing {
  collection: string
  tokenId: bigint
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

export interface UserAuction {
  collection: string
  tokenId: bigint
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
 * Hook to fetch marketplace listings and auctions for a specific user address
 */
export const useUserMarketplaceListings = (userAddress?: string) => {
  const [listings, setListings] = useState<UserListing[]>([])
  const [auctions, setAuctions] = useState<UserAuction[]>([])
  const [loading, setLoading] = useState(true)
  const publicClient = usePublicClient()

  // Get all collections from factory
  const { data: collections } = useReadContract({
    address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
    functionName: 'getDeployedCollections',
  })

  useEffect(() => {
    let intervalId: NodeJS.Timeout;
    
    const fetchUserListings = async () => {
      console.log(`👤 Fetching marketplace listings for user: ${userAddress}`)
      
      if (!collections || !(collections as string[]).length || !publicClient || !userAddress) {
        console.log('❌ Missing requirements for user listings')
        setLoading(false)
        return
      }

      setLoading(true)
      const userListings: UserListing[] = []
      const userAuctions: UserAuction[] = []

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

          // Check each token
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

              if (nftOwner.toLowerCase() !== MARKETPLACE_CONTRACT_ADDRESS.toLowerCase()) {
                continue
              }

              // Check listing
              // @ts-ignore
              const listingData = await publicClient.readContract({
                address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                abi: MARKETPLACE_ABI,
                functionName: 'listings',
                args: [collection as `0x${string}`, tokenId],
              })

              const [, , seller, price, active, isPrivate, allowedBuyer] = listingData as readonly [string, bigint, string, bigint, boolean, boolean, string]

              // Check if this listing belongs to the user
              if (active && seller.toLowerCase() === userAddress.toLowerCase()) {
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
                  
                  const metadata = await response.json()

                  if (metadata.image?.startsWith('ipfs://')) {
                    metadata.image = metadata.image.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/')
                  }

                  userListings.push({
                    collection,
                    tokenId,
                    price,
                    isPrivate,
                    allowedBuyer,
                    metadata,
                  })
                } catch (metaErr) {
                  userListings.push({
                    collection,
                    tokenId,
                    price,
                    isPrivate,
                    allowedBuyer,
                  })
                }
              }

              // Check auction
              // @ts-ignore
              const auctionData = await publicClient.readContract({
                address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                abi: MARKETPLACE_ABI,
                functionName: 'auctions',
                args: [collection as `0x${string}`, tokenId],
              })

              const [, , auctionSeller, minBid, highestBid, highestBidder, endTime, auctionActive, auctionIsPrivate, allowedBidder] = auctionData as readonly [string, bigint, string, bigint, bigint, string, bigint, boolean, boolean, string]

              // Check if this auction belongs to the user
              if (auctionActive && auctionSeller.toLowerCase() === userAddress.toLowerCase()) {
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
                  
                  const metadata = await response.json()

                  if (metadata.image?.startsWith('ipfs://')) {
                    metadata.image = metadata.image.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/')
                  }

                  userAuctions.push({
                    collection,
                    tokenId,
                    minBid,
                    highestBid,
                    highestBidder,
                    endTime,
                    isPrivate: auctionIsPrivate,
                    allowedBidder,
                    metadata,
                  })
                } catch (metaErr) {
                  userAuctions.push({
                    collection,
                    tokenId,
                    minBid,
                    highestBid,
                    highestBidder,
                    endTime,
                    isPrivate: auctionIsPrivate,
                    allowedBidder,
                  })
                }
              }
            } catch (err) {
              continue
            }
          }
        }

        console.log(`✅ User ${userAddress} has ${userListings.length} active listings`)
        console.log(`✅ User ${userAddress} has ${userAuctions.length} active auctions`)
        setListings(userListings)
        setAuctions(userAuctions)
      } catch (error) {
        console.error('❌ Error fetching user marketplace listings:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchUserListings()
    
    // Set up auto-refresh every 60 seconds (1 minute) for user's listings/auctions
    if (collections && publicClient && userAddress) {
      intervalId = setInterval(() => {
        fetchUserListings()
      }, 60000)
    }
    
    return () => {
      if (intervalId) {
        clearInterval(intervalId)
      }
    }
  }, [collections, publicClient, userAddress])

  return {
    listings,
    auctions,
    loading,
    totalListings: listings.length + auctions.length,
  }
}
