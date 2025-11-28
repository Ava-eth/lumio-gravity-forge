import { useState, useEffect } from 'react'
import { usePublicClient, useReadContract } from 'wagmi'
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI, NFT_COLLECTION_FACTORY_CONFIG } from '@/config/contracts'
import { NFT_COLLECTION_ABI } from '@/config/contracts'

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
      console.log('🔍 Starting marketplace listings fetch...')
      console.log('📦 Collections from factory:', collections)
      console.log('🌐 Public client ready:', !!publicClient)
      
      if (!collections || !(collections as string[]).length || !publicClient) {
        console.log('❌ Missing requirements - collections or client')
        setLoading(false)
        return
      }

      setLoading(true)
      const allListings: ActiveListing[] = []
      const allAuctions: ActiveAuction[] = []

      try {
        for (const collection of collections as string[]) {
          console.log(`🔎 Scanning collection: ${collection}`)
          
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
            console.log(`📊 Collection ${collection} has ${tokenCounter} tokens`)
          } catch (err) {
            console.log(`❌ No tokens minted in collection ${collection}`)
            continue
          }

          // Check each token for active listings/auctions
          for (let tokenId = 0n; tokenId < tokenCounter; tokenId++) {
            try {
              console.log(`🔍 Checking token #${tokenId} in ${collection}`)
              
              // Verify NFT owner - should be marketplace if listed
              // @ts-ignore
              const nftOwner = await publicClient.readContract({
                address: collection as `0x${string}`,
                abi: NFT_COLLECTION_ABI,
                functionName: 'ownerOf',
                args: [tokenId],
              }) as string

              console.log(`👤 Token #${tokenId} owner: ${nftOwner}`)
              console.log(`🏪 Marketplace address: ${MARKETPLACE_CONTRACT_ADDRESS}`)
              console.log(`✅ Is in escrow: ${nftOwner.toLowerCase() === MARKETPLACE_CONTRACT_ADDRESS.toLowerCase()}`)

              // Check for listing
              // @ts-ignore - wagmi type issue with readContract
              const listingData = await publicClient.readContract({
                address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                abi: MARKETPLACE_ABI,
                functionName: 'listings',
                args: [collection as `0x${string}`, tokenId],
              })

              const [listingCollection, listingTokenId, seller, price, active, isPrivate, allowedBuyer] = listingData as readonly [string, bigint, string, bigint, boolean, boolean, string]

              console.log(`📋 Listing data for token #${tokenId}:`, {
                seller,
                price: price.toString(),
                active,
                isPrivate,
                inEscrow: nftOwner.toLowerCase() === MARKETPLACE_CONTRACT_ADDRESS.toLowerCase()
              })

              // NFT must be in marketplace contract AND listing must be active
              if (active && nftOwner.toLowerCase() === MARKETPLACE_CONTRACT_ADDRESS.toLowerCase()) {
                console.log(`✅ Active listing found: ${collection} #${tokenId}`)
                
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
                  

                  // Normalize tokenURI: if ipfs://, convert to gateway; else use as-is
                  const normalizeUrl = (url: string) =>
                    url && url.startsWith('ipfs://')
                      ? url.replace('ipfs://', 'https://ipfs.io/ipfs/')
                      : url;
                  const fetchUrl = normalizeUrl(tokenURI);
                  const response = await fetch(fetchUrl);
                  const metadata = await response.json();
                  if (metadata.image) {
                    metadata.image = normalizeUrl(metadata.image);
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
                  console.error(`⚠️ Error fetching metadata for ${collection} #${tokenId}:`, metaErr)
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
              })

              const [, , auctionSeller, minBid, highestBid, highestBidder, endTime, auctionActive, auctionIsPrivate, allowedBidder] = auctionData as readonly [string, bigint, string, bigint, bigint, string, bigint, boolean, boolean, string]

              // NFT must be in marketplace contract AND auction must be active
              if (auctionActive && nftOwner.toLowerCase() === MARKETPLACE_CONTRACT_ADDRESS.toLowerCase()) {
                console.log(`🔨 Active auction found: ${collection} #${tokenId}`)
                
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
                  if (tokenURI.startsWith('ipfs://')) {
                    tokenURI = tokenURI.replace('ipfs://', 'https://ipfs.io/ipfs/')
                  }

                  const response = await fetch(tokenURI)
                  const metadata = await response.json()

                  // Handle IPFS image URLs in metadata
                  if (metadata.image?.startsWith('ipfs://')) {
                    metadata.image = metadata.image.replace('ipfs://', 'https://ipfs.io/ipfs/')
                  }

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
                } catch (metaErr) {
                  console.error(`⚠️ Error fetching auction metadata for ${collection} #${tokenId}:`, metaErr)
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
                  })
                }
              }
            } catch (err) {
              // Token might not exist or have issues - skip silently
              continue
            }
          }
        }

        console.log(`📋 Found ${allListings.length} active listings`)
        console.log(`🔨 Found ${allAuctions.length} active auctions`)
        setListings(allListings)
        setAuctions(allAuctions)
      } catch (error) {
        console.error('❌ Error fetching active listings:', error)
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
