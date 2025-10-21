import { useState, useEffect } from 'react'
import { useWriteContract, useWaitForTransactionReceipt, useAccount, useReadContract } from 'wagmi'
import { gravityChain } from '@/config/wagmi'
import { useToast } from '@/components/ui/use-toast'
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts'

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
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'approveNFTForMarketplace',
        args: [collectionAddress as `0x${string}`, tokenId],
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
        account: