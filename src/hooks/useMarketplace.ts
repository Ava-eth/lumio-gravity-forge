import { useState, useEffect } from 'react'
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi'
import { parseEther } from 'viem'
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/wagmi'
import { useToast } from '@/components/ui/use-toast'

export interface MarketItem {
  tokenId: bigint
  seller: string
  owner: string
  price: bigint
  sold: boolean
  listingTime: bigint
  expirationTime: bigint
  creator: string
  royaltyPoints: number
  isAuction: boolean
  auctionId: bigint
}

export interface Auction {
  auctionId: bigint
  tokenId: bigint
  seller: string
  startPrice: bigint
  reservePrice: bigint
  startTime: bigint
  endTime: bigint
  highestBidder: string
  highestBid: bigint
  ended: boolean
}

export const useMarketplace = () => {
  const { toast } = useToast()
  const { writeContract, data: hash, error, isPending } = useWriteContract()
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash,
  })

  const [marketItems, setMarketItems] = useState<MarketItem[]>([])
  const [activeAuctions, setActiveAuctions] = useState<Auction[]>([])

  const buyNFT = async (tokenId: bigint, price: bigint) => {
    try {
      writeContract({
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        abi: MARKETPLACE_ABI,
        functionName: 'createMarketSale',
        args: [tokenId],
        value: price,
      })
    } catch (error) {
      toast({
        title: "Transaction Failed",
        description: "Failed to buy NFT. Please try again.",
        variant: "destructive",
      })
    }
  }

  const placeBid = async (auctionId: bigint, bidAmount: string) => {
    try {
      writeContract({
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        abi: MARKETPLACE_ABI,
        functionName: 'placeBid',
        args: [auctionId],
        value: parseEther(bidAmount),
      })
    } catch (error) {
      toast({
        title: "Bid Failed",
        description: "Failed to place bid. Please try again.",
        variant: "destructive",
      })
    }
  }

  const endAuction = async (auctionId: bigint) => {
    try {
      writeContract({
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        abi: MARKETPLACE_ABI,
        functionName: 'endAuction',
        args: [auctionId],
      })
    } catch (error) {
      toast({
        title: "End Auction Failed",
        description: "Failed to end auction. Please try again.",
        variant: "destructive",
      })
    }
  }

  const refetchMarketItems = () => {
    // In production, this would fetch from the contract
    console.log("Refetching market items...")
  }

  const refetchAuctions = () => {
    // In production, this would fetch from the contract
    console.log("Refetching auctions...")
  }

  useEffect(() => {
    if (isConfirmed) {
      toast({
        title: "Transaction Successful",
        description: "Your transaction has been confirmed!",
      })
      refetchMarketItems()
      refetchAuctions()
    }
  }, [isConfirmed, toast])

  useEffect(() => {
    if (error) {
      toast({
        title: "Transaction Error",
        description: error.message,
        variant: "destructive",
      })
    }
  }, [error, toast])

  return {
    marketItems,
    activeAuctions,
    listingFee: parseEther("0.025"),
    buyNFT,
    placeBid,
    endAuction,
    refetchMarketItems,
    refetchAuctions,
    isPending,
    isConfirming,
    isConfirmed,
  }
}