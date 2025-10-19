import { useState, useEffect } from 'react'
import { useWriteContract, useWaitForTransactionReceipt, useAccount, useReadContract } from 'wagmi'
import { gravityChain } from '@/config/wagmi'
import { useToast } from '@/components/ui/use-toast'
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts'

const ERC721_ABI = [
  {
    type: 'function',
    name: 'approve',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'isApprovedForAll',
    stateMutability: 'view',
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'operator', type: 'address' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
  {
    type: 'function',
    name: 'setApprovalForAll',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'operator', type: 'address' },
      { name: 'approved', type: 'bool' },
    ],
    outputs: [],
  },
] as const

export const useMarketplace = () => {
  const { toast } = useToast()
  const { address } = useAccount()
  const { writeContractAsync, data: hash, isPending } = useWriteContract()
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({ hash })

  const [pendingWithdrawal, setPendingWithdrawal] = useState<bigint>(BigInt(0))

  // Read pending withdrawals
  const { data: pendingAmount } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'pendingWithdrawals',
    args: address ? [address] : undefined,
  })

  useEffect(() => {
    if (pendingAmount) {
      setPendingWithdrawal(pendingAmount as bigint)
    }
  }, [pendingAmount])

  const approveNFT = async (collectionAddress: string, tokenId: bigint) => {
    try {
      await writeContractAsync({
        abi: ERC721_ABI,
        address: collectionAddress as `0x${string}`,
        functionName: 'approve',
        args: [MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`, tokenId],
        chain: gravityChain,
        account: address,
      })
      toast({
        title: "Approval Successful",
        description: "NFT approved for marketplace listing",
      })
    } catch (error: any) {
      console.error('Approve error:', error)
      toast({
        title: "Approval Failed",
        description: error.message || "Failed to approve NFT",
        variant: "destructive",
      })
    }
  }

  const listNFT = async (
    collectionAddress: string,
    tokenId: bigint,
    price: bigint,
    isPrivate: boolean = false,
    allowedBuyer: string = '0x0000000000000000000000000000000000000000'
  ) => {
    try {
      await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'listNFT',
        args: [collectionAddress as `0x${string}`, tokenId, price, isPrivate, allowedBuyer as `0x${string}`],
        chain: gravityChain,
        account: address,
      })
      toast({
        title: "NFT Listed",
        description: "Your NFT has been listed on the marketplace",
      })
    } catch (error: any) {
      console.error('List NFT error:', error)
      toast({
        title: "Listing Failed",
        description: error.message || "Failed to list NFT",
        variant: "destructive",
      })
    }
  }

  const delistNFT = async (collectionAddress: string, tokenId: bigint) => {
    try {
      await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'delistNFT',
        args: [collectionAddress as `0x${string}`, tokenId],
        chain: gravityChain,
        account: address,
      })
      toast({
        title: "NFT Delisted",
        description: "Your NFT has been removed from the marketplace",
      })
    } catch (error: any) {
      console.error('Delist error:', error)
      toast({
        title: "Delisting Failed",
        description: error.message || "Failed to delist NFT",
        variant: "destructive",
      })
    }
  }

  const buyNFT = async (collectionAddress: string, tokenId: bigint, price: bigint) => {
    try {
      await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'buyNFT',
        args: [collectionAddress as `0x${string}`, tokenId],
        value: price,
        chain: gravityChain,
        account: address,
      })
      toast({
        title: "Purchase Successful",
        description: "NFT purchased successfully!",
      })
    } catch (error: any) {
      console.error('Buy NFT error:', error)
      toast({
        title: "Purchase Failed",
        description: error.message || "Failed to buy NFT",
        variant: "destructive",
      })
    }
  }

  const createAuction = async (
    collectionAddress: string,
    tokenId: bigint,
    minBid: bigint,
    duration: bigint,
    isPrivate: boolean = false,
    allowedBidder: string = '0x0000000000000000000000000000000000000000'
  ) => {
    try {
      await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'createAuction',
        args: [collectionAddress as `0x${string}`, tokenId, minBid, duration, isPrivate, allowedBidder as `0x${string}`],
        chain: gravityChain,
        account: address,
      })
      toast({
        title: "Auction Created",
        description: "Your auction has been created successfully",
      })
    } catch (error: any) {
      console.error('Create auction error:', error)
      toast({
        title: "Auction Creation Failed",
        description: error.message || "Failed to create auction",
        variant: "destructive",
      })
    }
  }

  const placeBid = async (collectionAddress: string, tokenId: bigint, bidAmount: bigint) => {
    try {
      await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'placeBid',
        args: [collectionAddress as `0x${string}`, tokenId],
        value: bidAmount,
        chain: gravityChain,
        account: address,
      })
      toast({
        title: "Bid Placed",
        description: "Your bid has been placed successfully",
      })
    } catch (error: any) {
      console.error('Place bid error:', error)
      toast({
        title: "Bid Failed",
        description: error.message || "Failed to place bid",
        variant: "destructive",
      })
    }
  }

  const endAuction = async (collectionAddress: string, tokenId: bigint) => {
    try {
      await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'endAuction',
        args: [collectionAddress as `0x${string}`, tokenId],
        chain: gravityChain,
        account: address,
      })
      toast({
        title: "Auction Ended",
        description: "Auction has been finalized",
      })
    } catch (error: any) {
      console.error('End auction error:', error)
      toast({
        title: "Failed to End Auction",
        description: error.message || "Failed to end auction",
        variant: "destructive",
      })
    }
  }

  const cancelAuction = async (collectionAddress: string, tokenId: bigint) => {
    try {
      await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'cancelAuction',
        args: [collectionAddress as `0x${string}`, tokenId],
        chain: gravityChain,
        account: address,
      })
      toast({
        title: "Auction Cancelled",
        description: "Your auction has been cancelled",
      })
    } catch (error: any) {
      console.error('Cancel auction error:', error)
      toast({
        title: "Cancellation Failed",
        description: error.message || "Failed to cancel auction",
        variant: "destructive",
      })
    }
  }

  const withdrawPending = async () => {
    try {
      await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'withdrawPending',
        chain: gravityChain,
        account: address,
      })
      toast({
        title: "Withdrawal Successful",
        description: "Funds withdrawn successfully",
      })
    } catch (error: any) {
      console.error('Withdraw error:', error)
      toast({
        title: "Withdrawal Failed",
        description: error.message || "Failed to withdraw funds",
        variant: "destructive",
      })
    }
  }

  return {
    approveNFT,
    listNFT,
    delistNFT,
    buyNFT,
    createAuction,
    placeBid,
    endAuction,
    cancelAuction,
    withdrawPending,
    pendingWithdrawal,
    isPending,
    isConfirming,
    isConfirmed,
  }
}
