import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'
import { useMarketplace as useContractMarketplace } from '@/hooks/useMarketplace'
import { useWallet } from '@/hooks/useWallet'
import { useToast } from '@/components/ui/use-toast'

export interface MarketplaceItem {
  marketplace_item_id: string
  nft_id: string
  nft_name: string
  nft_description: string
  nft_image_url: string
  nft_attributes: any
  creator_wallet: string
  owner_wallet: string
  seller_wallet: string
  price: number
  currency: string
  listing_type: 'fixed_price' | 'auction'
  created_at: string
  expires_at?: string
  auction_end_time?: string
  highest_bid: number
  token_id?: number
  contract_address?: string
}

export const useMarketplaceData = () => {
  const { toast } = useToast()
  const { address } = useWallet()
  const queryClient = useQueryClient()
  const contractMarketplace = useContractMarketplace()

  // Fetch marketplace items from database
  const { data: marketplaceItems, isLoading, error } = useQuery({
    queryKey: ['marketplace-items'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_marketplace_items_with_nft_details')
      if (error) throw error
      return data as MarketplaceItem[]
    },
  })

  // Create marketplace listing
  const createListingMutation = useMutation({
    mutationFn: async ({ 
      nftId, 
      price, 
      currency = 'ETH', 
      listingType = 'fixed_price',
      tokenId,
      contractAddress 
    }: {
      nftId: string
      price: number
      currency?: string
      listingType?: 'fixed_price' | 'auction'
      tokenId?: number
      contractAddress?: string
    }) => {
      if (!address) throw new Error('Wallet not connected')

      const { data, error } = await supabase
        .from('marketplace_items')
        .insert({
          nft_id: nftId,
          seller_wallet_address: address,
          price,
          currency,
          listing_type: listingType,
          token_id: tokenId,
          contract_address: contractAddress,
        })
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['marketplace-items'] })
      toast({
        title: "Success",
        description: "NFT listed for sale successfully!",
      })
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    },
  })

  // Buy NFT (combines contract call and database update)
  const buyNFTMutation = useMutation({
    mutationFn: async ({ 
      marketplaceItemId, 
      tokenId, 
      price 
    }: {
      marketplaceItemId: string
      tokenId: bigint
      price: bigint
    }) => {
      if (!address) throw new Error('Wallet not connected')

      // Call smart contract
      await contractMarketplace.buyNFT(tokenId, price)

      // Update database
      const { error } = await supabase
        .from('marketplace_items')
        .update({ is_active: false })
        .eq('id', marketplaceItemId)

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['marketplace-items'] })
      toast({
        title: "Success",
        description: "NFT purchased successfully!",
      })
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    },
  })

  // Place bid (combines contract call and database update)
  const placeBidMutation = useMutation({
    mutationFn: async ({ 
      marketplaceItemId, 
      auctionId, 
      bidAmount 
    }: {
      marketplaceItemId: string
      auctionId: bigint
      bidAmount: string
    }) => {
      if (!address) throw new Error('Wallet not connected')

      // Call smart contract
      await contractMarketplace.placeBid(auctionId, bidAmount)

      // Record bid in database
      const { error } = await supabase
        .from('marketplace_bids')
        .insert({
          marketplace_item_id: marketplaceItemId,
          bidder_wallet_address: address,
          bid_amount: parseFloat(bidAmount),
        })

      if (error) throw error

      // Update highest bid in marketplace_items
      const { error: updateError } = await supabase
        .from('marketplace_items')
        .update({ 
          highest_bid: parseFloat(bidAmount),
          highest_bidder_wallet: address
        })
        .eq('id', marketplaceItemId)

      if (updateError) throw updateError
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['marketplace-items'] })
      toast({
        title: "Success",
        description: "Bid placed successfully!",
      })
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    },
  })

  return {
    marketplaceItems: marketplaceItems || [],
    isLoading,
    error,
    createListing: createListingMutation.mutate,
    buyNFT: buyNFTMutation.mutate,
    placeBid: placeBidMutation.mutate,
    isCreatingListing: createListingMutation.isPending,
    isBuying: buyNFTMutation.isPending,
    isPlacingBid: placeBidMutation.isPending,
  }
}