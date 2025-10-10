import { useState, useEffect } from 'react'
import { useWriteContract, useWaitForTransactionReceipt, useAccount } from 'wagmi'
import { gravityChain } from '@/config/wagmi'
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

// Simplified ABI for type safety
const MARKETPLACE_ABI = [
  {
    type: 'function',
    name: 'createMarketSale',
    stateMutability: 'payable',
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'placeBid',
    stateMutability: 'payable',
    inputs: [{ name: 'auctionId', type: 'uint256' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'endAuction',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'auctionId', type: 'uint256' }],
    outputs: [],
  },
] as const

const MARKETPLACE_ADDRESS = '0x9C7BEBa8F6eF6643aBd725e45a4E8387eF260649'

export const useMarketplace = () => {
  const { toast } = useToast()
  const { address } = useAccount()
  const { writeContractAsync, data: hash, error, isPending } = useWriteContract()
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash,
  })

  const [marketItems, setMarketItems] = useState<MarketItem[]>([])
  const [activeAuctions, setActiveAuctions] = useState<Auction[]>([])

  const buyNFT = async (tokenId: bigint, price: bigint) => {
    try {
      await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_ADDRESS as `0x${string}`,
        functionName: 'createMarketSale',
        args: [tokenId],
        value: price,
        chain: gravityChain,
        account: address,
      })
    } catch (error) {
      console.error('Buy NFT error:', error)
      toast({
        title: "Transaction Failed",
        description: "Failed to buy NFT. Please try again.",
        variant: "destructive",
      })
    }
  }

  const placeBid = async (auctionId: bigint, bidAmount: string) => {
    try {
      // Convert bidAmount from G to wei (18 decimals)
      const bidInWei = BigInt(Math.floor(parseFloat(bidAmount) * 1e18));
      
      await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_ADDRESS as `0x${string}`,
        functionName: 'placeBid',
        args: [auctionId],
        value: bidInWei,
        chain: gravityChain,
        account: address,
      })
    } catch (error) {
      console.error('Place bid error:', error)
      toast({
        title: "Bid Failed",
        description: "Failed to place bid. Please try again.",
        variant: "destructive",
      })
    }
  }

  const endAuction = async (auctionId: bigint) => {
    try {
      await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_ADDRESS as `0x${string}`,
        functionName: 'endAuction',
        args: [auctionId],
        chain: gravityChain,
        account: address,
      })
    } catch (error) {
      console.error('End auction error:', error)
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
    listingFee: BigInt(Math.floor(0.025 * 1e18)), // 0.025 G in wei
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