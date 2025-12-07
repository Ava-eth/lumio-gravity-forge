import { useReadContract } from 'wagmi'
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts'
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

export const useMarketplaceListing = (collectionAddress?: string, tokenId?: bigint) => {
  const { data: listingData } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'listings',
    args: collectionAddress && tokenId !== undefined ? [collectionAddress as `0x${string}`, tokenId] : undefined,
  })

  const { data: auctionData } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'auctions',
    args: collectionAddress && tokenId !== undefined ? [collectionAddress as `0x${string}`, tokenId] : undefined,
  })

  const listing = listingData ? {
    collection: (listingData as readonly any[])[0],
    tokenId: (listingData as readonly any[])[1],
    seller: (listingData as readonly any[])[2],
    price: (listingData as readonly any[])[3],
    active: (listingData as readonly any[])[4],
    isPrivate: (listingData as readonly any[])[5],
    allowedBuyer: (listingData as readonly any[])[6],
  } as Listing : undefined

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

  return {
    listing,
    auction,
    isListed: listing?.active || false,
    isAuction: auction?.active || false,
  }
}
