import { useReadContract } from 'wagmi'
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/wagmi'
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

export interface Auction {
  collection: string
  tokenId: bigint
  seller: string
  minBid: bigint
  highestBid: bigint
  highestBidder: string
  endTime: bigint
  active: boolean
  isPrivate: boolean
  allowedBidder: string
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

  const auction = auctionData ? {
    collection: (auctionData as readonly any[])[0],
    tokenId: (auctionData as readonly any[])[1],
    seller: (auctionData as readonly any[])[2],
    minBid: (auctionData as readonly any[])[3],
    highestBid: (auctionData as readonly any[])[4],
    highestBidder: (auctionData as readonly any[])[5],
    endTime: (auctionData as readonly any[])[6],
    active: (auctionData as readonly any[])[7],
    isPrivate: (auctionData as readonly any[])[8],
    allowedBidder: (auctionData as readonly any[])[9],
  } as Auction : undefined

  return {
    listing,
    auction,
    isListed: listing?.active || false,
    isAuction: auction?.active || false,
  }
}

export const useNFTDetails = (collectionAddress?: string, tokenId?: bigint) => {
  const { data: nftDetails } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'getNFTDetails',
    args: collectionAddress && tokenId !== undefined ? [collectionAddress as `0x${string}`, tokenId] : undefined,
  })

  if (!nftDetails) return null

  const [owner, price, active, metadataURI, formattedPrice] = nftDetails as [string, bigint, boolean, string, string]

  return {
    owner,
    price,
    active,
    metadataURI,
    formattedPrice,
  }
}
