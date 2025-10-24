import { useState, useEffect } from 'react'
import { useWriteContract, useWaitForTransactionReceipt, useAccount, useReadContract, useSwitchChain } from 'wagmi'
import { gravityChain } from '@/config/wagmi'
import { useToast } from '@/components/ui/use-toast'
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts'

export const useMarketplace = () => {
  const { toast } = useToast()
  const { address, chain } = useAccount()
  const { switchChainAsync } = useSwitchChain()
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

  // Helper function to ensure user is on Gravity chain
  const ensureGravityChain = async () => {
    if (chain?.id !== gravityChain.id) {
      toast({
        title: "Switching Network",
        description: "Please approve the network switch to Gravity Chain",
      })
      try {
        await switchChainAsync({ chainId: gravityChain.id })
      } catch (error: any) {
        toast({
          title: "Network Switch Required",
          description: "You must be on Gravity Chain to perform this action",
          variant: "destructive",
        })
        throw new Error("Network switch required")
      }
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
      
      // Sync ownership to database after successful listing
      const { supabase } = await import('@/integrations/supabase/client')
      await supabase
        .from('nft_metadata')
        .update({ 
          owner_address: MARKETPLACE_CONTRACT_ADDRESS.toLowerCase(),
          is_listed: true,
          price: Number(price) / 1e18,
          last_synced_at: new Date().toISOString(),
        })
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
      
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
      const userAddress = address // Save current user address before async operations
      
      await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'delistNFT',
        args: [collectionAddress as `0x${string}`, tokenId],
        chain: gravityChain,
        account: address,
      })
      
      // Sync ownership back to user after successful delisting
      if (userAddress) {
        const { supabase } = await import('@/integrations/supabase/client')
        await supabase
          .from('nft_metadata')
          .update({ 
            owner_address: userAddress.toLowerCase(),
            is_listed: false,
            price: null,
            last_synced_at: new Date().toISOString(),
          })
          .eq('collection_address', collectionAddress.toLowerCase())
          .eq('token_id', Number(tokenId))
      }
      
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
      await ensureGravityChain()
      
      const priceInG = Number(price) / 1e18
      const platformFeeAmount = priceInG * 0.025

      toast({
        title: "Confirm Purchase",
        description: `You're paying ${priceInG.toFixed(4)} G. Platform fee: ${platformFeeAmount.toFixed(4)} G (2.5%). Additional collection royalty may apply.`,
      })
      
      const txHash = await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'buyNFT',
        args: [collectionAddress as `0x${string}`, tokenId],
        value: price,
        chain: gravityChain,
        account: address,
      })
      
      // Update database after successful purchase
      if (address) {
        const { supabase } = await import('@/integrations/supabase/client')
        
        // Get seller address from marketplace listing
        const { data: metadata } = await supabase
          .from('nft_metadata')
          .select('owner_address, name, image_url')
          .eq('collection_address', collectionAddress.toLowerCase())
          .eq('token_id', Number(tokenId))
          .single()
        
        const sellerAddress = metadata?.owner_address
        
        // Update NFT ownership
        await supabase
          .from('nft_metadata')
          .update({ 
            owner_address: address.toLowerCase(),
            is_listed: false,
            price: null,
            last_synced_at: new Date().toISOString(),
          })
          .eq('collection_address', collectionAddress.toLowerCase())
          .eq('token_id', Number(tokenId))
        
        // Ensure buyer exists in users table
        const { data: buyerUser } = await supabase
          .from('users')
          .select('id, nfts_bought')
          .eq('wallet_address', address.toLowerCase())
          .single()
        
        if (!buyerUser) {
          await supabase.from('users').insert({ 
            wallet_address: address.toLowerCase(),
            nfts_bought: 1
          })
        } else {
          // Increment nfts_bought counter
          await supabase
            .from('users')
            .update({ nfts_bought: (buyerUser.nfts_bought || 0) + 1 })
            .eq('wallet_address', address.toLowerCase())
        }
        
        // Ensure seller exists and update nfts_sold
        if (sellerAddress) {
          const { data: sellerUser } = await supabase
            .from('users')
            .select('id, nfts_sold')
            .eq('wallet_address', sellerAddress.toLowerCase())
            .single()
          
          if (!sellerUser) {
            await supabase.from('users').insert({ 
              wallet_address: sellerAddress.toLowerCase(),
              nfts_sold: 1
            })
          } else {
            await supabase
              .from('users')
              .update({ nfts_sold: (sellerUser.nfts_sold || 0) + 1 })
              .eq('wallet_address', sellerAddress.toLowerCase())
          }
          
          // Record purchase activity
          await supabase.from('activities').insert({
            activity_type: 'purchase',
            from_address: sellerAddress.toLowerCase(),
            to_address: address.toLowerCase(),
            buyer_address: address.toLowerCase(),
            seller_address: sellerAddress.toLowerCase(),
            collection_address: collectionAddress.toLowerCase(),
            token_id: Number(tokenId),
            price: priceInG,
            currency: 'G',
            transaction_hash: txHash,
            nft_name: metadata?.name,
            nft_image_url: metadata?.image_url
          })
        }
      }
      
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
      await ensureGravityChain()
      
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
      await ensureGravityChain()
      
      const bidInG = Number(bidAmount) / 1e18
      const platformFeeAmount = bidInG * 0.025

      toast({
        title: "Placing Bid",
        description: `Bidding ${bidInG.toFixed(4)} G. If you win: Platform fee: ${platformFeeAmount.toFixed(4)} G (2.5%) + collection royalty will be deducted.`,
      })
      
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
      await ensureGravityChain()
      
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
