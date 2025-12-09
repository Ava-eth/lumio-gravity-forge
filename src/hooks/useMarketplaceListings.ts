import { useReadContract, useReadContracts } from 'wagmi'
import { 
  MARKETPLACE_CONTRACT_ADDRESS, 
  MARKETPLACE_ABI,
  MARKETPLACE_V1_CONTRACT_ADDRESS,
  MARKETPLACE_V1_ABI
} from '@/config/contracts'
import { gravityChain } from '@/config/wagmi'
import { useState, useEffect } from 'react'

export interface Listing {
  collection: string
  tokenId: bigint
  seller: string
  price: bigint
  active: boolean
  isPrivate: boolean
  allowedBuyer: string
  marketplace?: 'v1' | 'v2' // Track which marketplace the listing is on
}

// V2 Marketplace Auction struct (simplified - no private auctions)
export interface Auction {
  collection: string
  tokenId: bigint
  seller: string
  startingPrice: bigint  // V2 renamed from minBid
  highestBid: bigint
  highestBidder: string
  endTime: bigint
  active: boolean
}

/**
 * Hook to check listing status on BOTH V1 and V2 marketplaces
 * Returns the active listing from whichever marketplace has it
 */
export const useMarketplaceListing = (collectionAddress?: string, tokenId?: bigint) => {
  // Query V2 marketplace (current default)
  const { data: v2ListingData } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'listings',
    args: collectionAddress && tokenId !== undefined ? [collectionAddress as `0x${string}`, tokenId] : undefined,
  })

  // Query V1 marketplace (legacy - for NFTs listed before V2 migration)
  const { data: v1ListingData } = useReadContract({
    address: MARKETPLACE_V1_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_V1_ABI,
    functionName: 'listings',
    args: collectionAddress && tokenId !== undefined ? [collectionAddress as `0x${string}`, tokenId] : undefined,
  })

  // Query V2 auction (V1 doesn't have auctions - only V2)
  const { data: auctionData } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'auctions',
    args: collectionAddress && tokenId !== undefined ? [collectionAddress as `0x${string}`, tokenId] : undefined,
  })

  // Parse V2 listing
  const v2Listing = v2ListingData ? {
    collection: (v2ListingData as readonly any[])[0],
    tokenId: (v2ListingData as readonly any[])[1],
    seller: (v2ListingData as readonly any[])[2],
    price: (v2ListingData as readonly any[])[3],
    active: (v2ListingData as readonly any[])[4],
    isPrivate: (v2ListingData as readonly any[])[5],
    allowedBuyer: (v2ListingData as readonly any[])[6],
    marketplace: 'v2' as const,
  } : undefined

  // Parse V1 listing (same struct as V2)
  const v1Listing = v1ListingData ? {
    collection: (v1ListingData as readonly any[])[0],
    tokenId: (v1ListingData as readonly any[])[1],
    seller: (v1ListingData as readonly any[])[2],
    price: (v1ListingData as readonly any[])[3],
    active: (v1ListingData as readonly any[])[4],
    isPrivate: (v1ListingData as readonly any[])[5],
    allowedBuyer: (v1ListingData as readonly any[])[6],
    marketplace: 'v1' as const,
  } : undefined

  // Return the active listing - prioritize V2, fallback to V1
  const listing: Listing | undefined = v2Listing?.active 
    ? v2Listing 
    : (v1Listing?.active ? v1Listing : (v2Listing || v1Listing))

  // V2 Marketplace Auction struct: collection, tokenId, seller, startingPrice, highestBid, highestBidder, endTime, active
  const auction = auctionData ? {
    collection: (auctionData as readonly any[])[0],
    tokenId: (auctionData as readonly any[])[1],
    seller: (auctionData as readonly any[])[2],
    startingPrice: (auctionData as readonly any[])[3],  // V2 renamed from minBid
    highestBid: (auctionData as readonly any[])[4],
    highestBidder: (auctionData as readonly any[])[5],
    endTime: (auctionData as readonly any[])[6],
    active: (auctionData as readonly any[])[7],
  } as Auction : undefined

  // Check if listed on either marketplace
  const isV1Listed = v1Listing?.active || false
  const isV2Listed = v2Listing?.active || false

  return {
    listing,
    auction,
    isListed: isV1Listed || isV2Listed,
    isAuction: auction?.active || false,
    // Additional info for debugging/UI
    isV1Listing: isV1Listed,
    isV2Listing: isV2Listed,
    marketplaceVersion: isV1Listed ? 'v1' : (isV2Listed ? 'v2' : undefined),
  }
}
