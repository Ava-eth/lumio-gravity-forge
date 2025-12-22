import { useState, useEffect } from 'react'
import { usePublicClient, useReadContract } from 'wagmi'
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI, NFT_COLLECTION_FACTORY_CONFIG } from '@/config/contracts'
import { NFT_COLLECTION_ABI } from '@/config/contracts'
import { resolveUrl } from '@/lib/ipfs-resolver';

const DEBUG = import.meta.env.DEV && false;

export interface ActiveListing {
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

export interface ActiveAuction {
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

export const useActiveListings = () => {
  const [listings, setListings] = useState<ActiveListing[]>([])
  const [auctions, setAuctions] = useState<ActiveAuction[]>([])
  const [loading, setLoading] = useState(true)
  const publicClient = usePublicClient()

  // Get all collections from factory
  const { data: collections } = useReadContract({
    address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
    functionName: 'getDeployedCollections',
  })

  useEffect(() => {
    const fetchActiveListings = async () => {
      DEBUG && console.log('🔍 Starting marketplace listings fetch...')
      DEBUG && console.log('📦 Collections from factory:', collections)
      DEBUG && console.log('🌐 Public client ready:', !!publicClient)
      
      if (!collections || !(collections as string[]).length || !publicClient) {
        DEBUG && console.log('❌ Missing requirements - collections or client')
        setLoading(false)
        return
      }

      setLoading(true)
      const allListings: ActiveListing[] = []
      const allAuctions: ActiveAuction[] = []

      try {
        for (const collection of collections as string[]) {
          DEBUG && console.log(`🔎 Scanning collection: ${collection}`)
          
          // Get token counter to know how many NFTs exist
          let tokenCounter = 0n
          try {
            // @ts-ignore - wagmi type issue with readContract
            const result = await publicClient.readContract({
              address: collection as `0x${string}`,
              abi: NFT_COLLECTION_ABI,
              functionName: 'tokenCounter',
            })
            tokenCounter = result as bigint
            DEBUG && console.log(`📊 Collection ${collection} has ${tokenCounter} tokens`)
          } catch (err) {
            DEBUG && console.log(`❌ No tokens minted in collection ${collection}`)
            continue
          }

          // Check each token for active listings/auctions
          for (let tokenId = 0n; tokenId < tokenCounter; tokenId++) {
            try {
              DEBUG && console.log(`🔍 Checking token #${tokenId} in ${collection}`)
              
              // Verify NFT owner - should be marketplace if listed
              // @ts-ignore
              const nftOwner = await publicClient.readContract({
                address: collection as `0x${string}`,
                abi: NFT_COLLECTION_ABI,
                functionName: 'ownerOf',
                args: [tokenId],
              }) as string

              DEBUG && console.log(`👤 Token #${tokenId} owner: ${nftOwner}`)
              DEBUG && console.log(`🏪 Marketplace address: ${MARKETPLACE_CONTRACT_ADDRESS}`)
              DEBUG && console.log(`✅ Is in escrow: ${nftOwner.toLowerCase() === MARKETPLACE_CONTRACT_ADDRESS.toLowerCase()}`)

              // Check for listing
              // @ts-ignore - wagmi type issue with readContract
              const listingData = await publicClient.readContract({
                address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                abi: MARKETPLACE_ABI,
                functionName: 'listings',
                args: [collection as `0x${string}`, tokenId],
              })

              const [listingCollection, listingTokenId, seller, price, active, isPrivate, allowedBuyer] = listingData as readonly [string, bigint, string, bigint, boolean, boolean, string]

              DEBUG && console.log(`📋 Listing data for token #${tokenId}:`, {
                seller,
                price: price.toString(),
                active,
                isPrivate,
                inEscrow: nftOwner.toLowerCase() === MARKETPLACE_CONTRACT_ADDRESS.toLowerCase()
              })

              // NFT must be in marketplace contract AND listing must be active
              if (active && nftOwner.toLowerCase() === MARKETPLACE_CONTRACT_ADDRESS.toLowerCase()) {
                DEBUG && console.log(`✅ Active listing found: ${collection} #${tokenId}`)
                
                // Fetch metadata
                try {
                  // @ts-ignore - wagmi type issue with readContract
                  const tokenURIResult = await publicClient.readContract({
                    address: collection as `0x${string}`,
                    abi: NFT_COLLECTION_ABI,
                    functionName: 'tokenURI',
                    args: [tokenId],
                  })
                  let tokenURI = tokenURIResult as string
                  
                  // Handle IPFS URLs
                  const metadataUrl = resolveUrl(tokenURI) || tokenURI;

                  const response = await fetch(metadataUrl)
                  const metadata = await response.json()

                  // Handle IPFS image URLs in metadata
                  if (metadata.image) {
                    metadata.image = resolveUrl(metadata.image) || metadata.image;
                  }

                  allListings.push({
                    collection,
                    tokenId,
                    seller,
                    price,
                    isPrivate,
                    allowedBuyer,
                    metadata,
                  })
                } catch (metaErr) {
                  DEBUG && console.error(`⚠️ Error fetching metadata for ${collection} #${tokenId}:`, metaErr)
                  allListings.push({
                    collection,
                    tokenId,
                    seller,
                    price,
                    isPrivate,
                    allowedBuyer,
                  })
                }
              }

              // Check for auction
              // @ts-ignore - wagmi type issue with readContract
              const auctionData = await publicClient.readContract({
                address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                abi: MARKETPLACE_ABI,
                functionName: 'auctions',
                args: [collection as `0x${string}`, tokenId],
              }) as unknown

              const auctionArray = auctionData as readonly [string, bigint, string, bigint, bigint, string, bigint, boolean]
              const [, , auctionSeller, minBid, highestBid, highestBidder, endTime, auctionActive] = auctionArray

              // NFT must be in marketplace contract AND auction must be active
              if (auctionActive && nftOwner.toLowerCase() === MARKETPLACE_CONTRACT_ADDRESS.toLowerCase()) {
                DEBUG && console.log(`🔨 Active auction found: ${collection} #${tokenId}`)
                
                // Fetch metadata
                try {
                  // @ts-ignore - wagmi type issue with readContract
                  const tokenURIResult = await publicClient.readContract({
                    address: collection as `0x${string}`,
                    abi: NFT_COLLECTION_ABI,
                    functionName: 'tokenURI',
                    args: [tokenId],
                  })
                  let tokenURI = tokenURIResult as string
                  
                  // Handle IPFS URLs
                  const metadataUrl = resolveUrl(tokenURI) || tokenURI;

                  const response = await fetch(metadataUrl)
                  const metadata = await response.json()

                  // Handle IPFS image URLs in metadata
                  if (metadata.image) {
                    metadata.image = resolveUrl(metadata.image) || metadata.image;
                  }

                  allAuctions.push({
                    collection,
                    tokenId,
                    seller: auctionSeller,
                    minBid,
                    highestBid,
                    highestBidder,
                    endTime,
                    isPrivate: false,
                    allowedBidder: '0x0000000000000000000000000000000000000000',
                    metadata,
                  })
                } catch (metaErr) {
                  DEBUG && console.error(`⚠️ Error fetching auction metadata for ${collection} #${tokenId}:`, metaErr)
                  allAuctions.push({
                    collection,
                    tokenId,
                    seller: auctionSeller,
                    minBid,
                    highestBid,
                    highestBidder,
                    endTime,
                    isPrivate: false,
                    allowedBidder: '0x0000000000000000000000000000000000000000',
                  })
                }
              }
            } catch (err) {
              // Token might not exist or have issues - skip silently
              continue
            }
          }
        }

        DEBUG && console.log(`📋 Found ${allListings.length} active listings`)
        DEBUG && console.log(`🔨 Found ${allAuctions.length} active auctions`)
        setListings(allListings)
        setAuctions(allAuctions)
      } catch (error) {
        DEBUG && console.error('❌ Error fetching active listings:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchActiveListings()
  }, [collections, publicClient])

  return {
    listings,
    auctions,
    loading,
    allItems: [...listings, ...auctions],
  }
}
