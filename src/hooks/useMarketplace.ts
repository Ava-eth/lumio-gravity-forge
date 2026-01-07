import { useState, useEffect } from 'react'
import { useWriteContract, useWaitForTransactionReceipt, useAccount, useReadContract, useSwitchChain } from 'wagmi'
import { useQueryClient } from '@tanstack/react-query'
import { gravityChain } from '@/config/wagmi'
import { useToast } from '@/components/ui/use-toast'
import { 
  MARKETPLACE_CONTRACT_ADDRESS, 
  MARKETPLACE_ABI,
  MARKETPLACE_V1_CONTRACT_ADDRESS,
  MARKETPLACE_V1_ABI 
} from '@/config/contracts'
import { nftCache } from '@/lib/indexeddb-cache'

const DEBUG = import.meta.env.DEV && false;

export const useMarketplace = () => {
  const { toast } = useToast()
  const queryClient = useQueryClient()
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
      DEBUG && console.log('🏷️ LIST NFT DEBUG - ACTUAL CONTRACT CALL:', {
        collectionAddress,
        tokenId: tokenId.toString(),
        priceParam: price.toString(),
        priceParamType: typeof price,
        priceInWei: price.toString(),
        priceInG: (Number(price) / 1e18).toFixed(6),
        isPrivate,
        allowedBuyer,
        note: '⚠️ THIS IS THE EXACT PRICE BEING STORED IN THE LISTINGS MAPPING'
      })
      
      const txHash = await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'listNFT',
        args: [collectionAddress as `0x${string}`, tokenId, price, isPrivate, allowedBuyer as `0x${string}`],
        chain: gravityChain,
        account: address,
      })
      
      // Sync ownership to database after successful listing
      const { supabase } = await import('@/integrations/supabase/client')
      
      // Get NFT metadata for activity recording
      const { data: metadata } = await supabase
        .from('nft_metadata')
        .select('name, image_url')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
        .maybeSingle()
      
      // CRITICAL: Set seller_address to current owner (YOU) before changing owner_address to contract
      // This ensures the trigger can track who the actual seller is
      // Also record marketplace_contract for V1/V2 delist detection
      await supabase
        .from('nft_metadata')
        .update({ 
          seller_address: address?.toLowerCase(), // ← Store seller FIRST
          owner_address: MARKETPLACE_CONTRACT_ADDRESS.toLowerCase(),
          is_listed: true,
          price: Number(price) / 1e18,
          marketplace_contract: MARKETPLACE_CONTRACT_ADDRESS.toLowerCase(), // ← Track which marketplace
          last_synced_at: new Date().toISOString(),
        })
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
      
      // Get user_id for notification
      const { data: userData } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', address?.toLowerCase())
        .maybeSingle()
      
      // Record list activity for notifications
      await supabase.from('activities').insert({
        user_id: userData?.id,
        activity_type: 'list',
        from_address: address?.toLowerCase(),
        seller_address: address?.toLowerCase(),
        collection_address: collectionAddress.toLowerCase(),
        token_id: Number(tokenId),
        nft_name: metadata?.name,
        nft_image_url: metadata?.image_url,
        price: Number(price) / 1e18,
        currency: 'G',
        transaction_hash: txHash,
        title: '📝 Listed for Sale',
        message: metadata?.name ? `${metadata.name} is now listed` : 'Your NFT is now listed',
        data_source: 'blockchain',
      })
      
      // Invalidate all caches to trigger refresh
      if (address) {
        // Invalidate React Query cache for wallet NFTs
        queryClient.invalidateQueries({ 
          queryKey: ['wallet-nfts-metadata', address.toLowerCase()] 
        })
        // Invalidate marketplace listings cache so new listing appears
        queryClient.invalidateQueries({ 
          queryKey: ['all-marketplace-listings-optimized'] 
        })
        // Invalidate IndexedDB cache
        await nftCache.invalidateWallet(address)
      }
      
      toast({
        title: "NFT Listed",
        description: "Your NFT has been listed on the marketplace",
      })
    } catch (error: any) {
      DEBUG && console.error('List NFT error:', error)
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
      const { supabase } = await import('@/integrations/supabase/client')
      
      // Check which marketplace the NFT is listed on (V1 or V2)
      const { data: nftData } = await supabase
        .from('nft_metadata')
        .select('marketplace_contract')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
        .maybeSingle()
      
      // Determine which marketplace to use for delisting
      const isV1Listing = nftData?.marketplace_contract?.toLowerCase() === MARKETPLACE_V1_CONTRACT_ADDRESS.toLowerCase()
      const marketplaceAddress = isV1Listing ? MARKETPLACE_V1_CONTRACT_ADDRESS : MARKETPLACE_CONTRACT_ADDRESS
      const marketplaceAbi = isV1Listing ? MARKETPLACE_V1_ABI : MARKETPLACE_ABI
      
      DEBUG && console.log('🔄 Delist NFT - Marketplace Detection:', {
        collection: collectionAddress,
        tokenId: tokenId.toString(),
        storedMarketplace: nftData?.marketplace_contract,
        isV1Listing,
        usingMarketplace: marketplaceAddress
      })
      
      const txHash = await writeContractAsync({
        abi: marketplaceAbi,
        address: marketplaceAddress as `0x${string}`,
        functionName: 'delistNFT',
        args: [collectionAddress as `0x${string}`, tokenId],
        chain: gravityChain,
        account: address,
      })
      
      // Sync ownership back to user after successful delisting
      if (userAddress) {
        // Get NFT metadata for activity recording
        const { data: metadata } = await supabase
          .from('nft_metadata')
          .select('name, image_url')
          .eq('collection_address', collectionAddress.toLowerCase())
          .eq('token_id', Number(tokenId))
          .maybeSingle()
        
        await supabase
          .from('nft_metadata')
          .update({ 
            owner_address: userAddress.toLowerCase(),
            is_listed: false,
            price: null,
            marketplace_contract: null, // Clear marketplace reference
            last_synced_at: new Date().toISOString(),
          })
          .eq('collection_address', collectionAddress.toLowerCase())
          .eq('token_id', Number(tokenId))
        
        // Note: Delist activity is recorded by useMarketplaceEventListener from blockchain events
        // to prevent duplicate notifications
        
        // Invalidate all caches to trigger refresh
        queryClient.invalidateQueries({ 
          queryKey: ['wallet-nfts-metadata', userAddress.toLowerCase()] 
        })
        await nftCache.invalidateWallet(userAddress)
      }
      
      toast({
        title: "NFT Delisted",
        description: "Your NFT has been removed from the marketplace",
      })
    } catch (error: any) {
      DEBUG && console.error('Delist error:', error)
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
      
      DEBUG && console.log('🔍 BUY NFT DEBUG - INPUT PARAMETERS:', {
        collectionAddress,
        tokenId: tokenId.toString(),
        priceParam: price.toString(),
        priceParamType: typeof price,
        priceInWei: price.toString(),
        priceInG: (Number(price) / 1e18).toFixed(6),
      })
      
      // Check which marketplace the NFT is listed on (V1 or V2)
      // First try database for faster lookup
      const { supabase } = await import('@/integrations/supabase/client')
      const { data: nftData, error: nftError } = await supabase
        .from('nft_metadata')
        .select('marketplace_contract, owner_address')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
        .single()
      
      // Determine marketplace version: check marketplace_contract column or owner_address
      const isV1Listing = 
        nftData?.marketplace_contract?.toLowerCase() === MARKETPLACE_V1_CONTRACT_ADDRESS.toLowerCase() ||
        nftData?.owner_address?.toLowerCase() === MARKETPLACE_V1_CONTRACT_ADDRESS.toLowerCase()
      
      const marketplaceAddress = isV1Listing ? MARKETPLACE_V1_CONTRACT_ADDRESS : MARKETPLACE_CONTRACT_ADDRESS
      const marketplaceAbi = isV1Listing ? MARKETPLACE_V1_ABI : MARKETPLACE_ABI
      
      DEBUG && console.log('🔍 BUY NFT - MARKETPLACE DETECTION:', {
        isV1Listing,
        marketplaceAddress,
        marketplaceContract: nftData?.marketplace_contract,
        ownerAddress: nftData?.owner_address,
        v1Address: MARKETPLACE_V1_CONTRACT_ADDRESS,
        v2Address: MARKETPLACE_CONTRACT_ADDRESS,
      })
      
      const priceInG = Number(price) / 1e18
      const platformFeeAmount = priceInG * 0.025
      const sellerReceives = priceInG - platformFeeAmount

      toast({
        title: "Confirm Purchase",
        description: `Total: ${priceInG.toFixed(4)} G (You pay the full price). Breakdown: Seller receives ${sellerReceives.toFixed(4)} G, Platform fee ${platformFeeAmount.toFixed(4)} G (2.5%). Royalties may apply.`,
      })
      
      // 🚨 CRITICAL VERIFICATION: Ensure we're sending the FULL listing price
      DEBUG && console.warn('🚨 CRITICAL - BUYER PAYS FULL PRICE:', {
        YOU_PAY_TOTAL: `${priceInG} G`,
        msgValueInWei: price.toString(),
        msgValueInG: priceInG.toFixed(6),
        marketplaceVersion: isV1Listing ? 'V1' : 'V2',
        breakdownInfo: {
          sellerReceives: `${sellerReceives.toFixed(4)} G (after 2.5% fee)`,
          platformFee: `${platformFeeAmount.toFixed(4)} G`,
          royalties: 'May apply (deducted by contract)'
        },
        IMPORTANT: '⚠️ Wallet MUST deduct FULL price + gas fee separately',
        expectedWalletDeduction: `${priceInG} G + gas fees`,
        NOTE: 'If wallet shows less than this, there is a BUG'
      })
      
      const txHash = await writeContractAsync({
        abi: marketplaceAbi,
        address: marketplaceAddress as `0x${string}`,
        functionName: 'buyNFT',
        args: [collectionAddress as `0x${string}`, tokenId],
        value: price, // 🚨 MUST BE FULL PRICE - Contract handles fee distribution
        chain: gravityChain,
        account: address,
      })
      
      DEBUG && console.log('✅ BUY NFT DEBUG - TRANSACTION SENT:', {
        txHash,
        sentValue: price.toString(),
        sentValueG: priceInG,
      })
      
      // Update database after successful purchase
      if (address) {
        DEBUG && console.log('🔍 STARTING DATABASE UPDATE:', {
          buyerAddress: address,
          collectionAddress,
          tokenId: Number(tokenId),
          txHash
        })
        
        const { supabase } = await import('@/integrations/supabase/client')
        
        // Get seller address from marketplace_items BEFORE updating anything
        // CRITICAL: Don't use nft_metadata.owner_address because it gets updated to buyer below
        const { data: listingData, error: listingError } = await supabase
          .from('marketplace_items')
          .select('seller_wallet_address')
          .eq('contract_address', collectionAddress.toLowerCase())
          .eq('token_id', Number(tokenId))
          .eq('is_active', true)
          .single()
        
        if (listingError) {
          DEBUG && console.error('❌ Failed to get listing data from marketplace_items:', listingError)
        }
        
        // Fallback: get seller from nft_metadata.seller_address (set when NFT was listed)
        let sellerAddress = listingData?.seller_wallet_address
        
        if (!sellerAddress || sellerAddress === '0x0000000000000000000000000000000000000000') {
          DEBUG && console.log('🔍 Trying nft_metadata.seller_address as fallback...')
          const { data: metaData } = await supabase
            .from('nft_metadata')
            .select('seller_address')
            .eq('collection_address', collectionAddress.toLowerCase())
            .eq('token_id', Number(tokenId))
            .single()
          
          if (metaData?.seller_address && 
              metaData.seller_address !== MARKETPLACE_CONTRACT_ADDRESS.toLowerCase() &&
              metaData.seller_address !== MARKETPLACE_V1_CONTRACT_ADDRESS.toLowerCase()) {
            sellerAddress = metaData.seller_address
            DEBUG && console.log('✅ Found seller from nft_metadata:', sellerAddress)
          }
        }
        
        DEBUG && console.log('🔍 SELLER DEBUG:', {
          sellerAddress,
          listingData,
          listingError,
          isMarketplaceContract: sellerAddress?.toLowerCase() === MARKETPLACE_CONTRACT_ADDRESS.toLowerCase(),
          marketplaceContract: MARKETPLACE_CONTRACT_ADDRESS,
          hasValidSeller: !!sellerAddress && sellerAddress !== '0x0000000000000000000000000000000000000000'
        })
        
        if (!sellerAddress || sellerAddress === '0x0000000000000000000000000000000000000000') {
          DEBUG && console.error('❌ CRITICAL: No valid seller address found! Cannot record activities.')
          toast({
            title: "Warning",
            description: "Purchase successful but unable to record activity (no seller found)",
            variant: "destructive",
          })
          return
        }
        
        // Get NFT metadata for activity recording
        const { data: metadata } = await supabase
          .from('nft_metadata')
          .select('name, image_url')
          .eq('collection_address', collectionAddress.toLowerCase())
          .eq('token_id', Number(tokenId))
          .single()
        
        // Update NFT ownership (this changes owner_address to buyer)
        const { error: updateError } = await supabase
          .from('nft_metadata')
          .update({ 
            owner_address: address.toLowerCase(),
            is_listed: false,
            price: null,
            seller_address: null,
            marketplace_contract: null,
            last_synced_at: new Date().toISOString(),
          })
          .eq('collection_address', collectionAddress.toLowerCase())
          .eq('token_id', Number(tokenId))
        
        if (updateError) {
          DEBUG && console.error('❌ Failed to update NFT metadata:', updateError)
        }
        
        // Ensure buyer exists in users table (but DON'T manually update nfts_bought - trigger will do it)
        const { data: buyerUser } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', address.toLowerCase())
          .maybeSingle()
        
        if (!buyerUser) {
          await supabase.from('users').insert({ 
            wallet_address: address.toLowerCase()
          })
        }
        
        // Ensure seller exists (but DON'T manually update nfts_sold - trigger will do it)
        if (sellerAddress) {
          const { data: sellerUser } = await supabase
            .from('users')
            .select('id')
            .eq('wallet_address', sellerAddress.toLowerCase())
            .maybeSingle()
          
          if (!sellerUser) {
            await supabase.from('users').insert({ 
              wallet_address: sellerAddress.toLowerCase()
            })
          }
          
          // Calculate and record platform fee (2.5% of sale price)
          const platformFee = priceInG * 0.025
          
          // Record platform fee
          const { error: feeError } = await supabase.from('platform_fees').insert({
            transaction_type: 'marketplace_sale',
            collection_address: collectionAddress.toLowerCase(),
            token_id: Number(tokenId),
            transaction_hash: txHash,
            fee_amount: platformFee,
            total_sale_amount: priceInG,
            seller_address: sellerAddress.toLowerCase(),
            buyer_address: address.toLowerCase(),
            currency: 'G'
          })
          
          if (feeError) {
            DEBUG && console.error('❌ Failed to record platform fee:', feeError)
          }
          
          DEBUG && console.log('📝 ABOUT TO INSERT PURCHASE ACTIVITY:', {
            activity_type: 'purchase',
            from_address: sellerAddress.toLowerCase(),
            to_address: address.toLowerCase(),
            buyer_address: address.toLowerCase(),
            seller_address: sellerAddress.toLowerCase(),
            collection_address: collectionAddress.toLowerCase(),
            token_id: Number(tokenId),
            price: priceInG,
            transaction_hash: txHash
          })
          
          // Get buyer's user_id for notification
          const { data: buyerUserData } = await supabase
            .from('users')
            .select('id')
            .eq('wallet_address', address.toLowerCase())
            .single()
          
          // Record purchase activity for buyer (with user_id for notification)
          const { data: purchaseData, error: purchaseError } = await supabase.from('activities').insert({
            user_id: buyerUserData?.id, // ✅ Add user_id so buyer gets notification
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
          }).select()
          
          if (purchaseError) {
            DEBUG && console.error('❌ Failed to record purchase activity:', {
              error: purchaseError,
              message: purchaseError.message,
              details: purchaseError.details,
              hint: purchaseError.hint,
              code: purchaseError.code
            })
          } else {
            DEBUG && console.log('✅ Purchase activity recorded successfully:', purchaseData)
          }
          
          DEBUG && console.log('📝 ABOUT TO INSERT SALE ACTIVITY:', {
            activity_type: 'sale',
            seller_address: sellerAddress.toLowerCase()
          })
          
          // Get seller's user_id for notification
          const { data: sellerUserData, error: sellerUserError } = await supabase
            .from('users')
            .select('id')
            .eq('wallet_address', sellerAddress.toLowerCase())
            .single()
          
          if (sellerUserError) {
            DEBUG && console.error('❌ Failed to get seller user_id:', sellerUserError)
          }
          
          if (!sellerUserData?.id) {
            DEBUG && console.warn('⚠️ WARNING: Seller user not found in database. They will not receive a notification!')
          }
          
          // Record sale activity for seller (needed for statistics AND notification)
          const { data: saleData, error: saleError } = await supabase.from('activities').insert({
            user_id: sellerUserData?.id, // ✅ Add user_id so seller gets notification
            activity_type: 'sale',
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
          }).select()
          
          if (saleError) {
            DEBUG && console.error('❌ Failed to record sale activity:', {
              error: saleError,
              message: saleError.message,
              details: saleError.details,
              hint: saleError.hint,
              code: saleError.code
            })
          } else {
            DEBUG && console.log('✅ Sale activity recorded successfully:', saleData)
          }
        }
      }
      
      toast({
        title: "Purchase Successful",
        description: "NFT purchased successfully!",
      })
    } catch (error: any) {
      DEBUG && console.error('Buy NFT error:', error)
      toast({
        title: "Purchase Failed",
        description: error.message || "Failed to buy NFT",
        variant: "destructive",
      })
    }
  }

  // V2 Marketplace: createAuction(collection, tokenId, startingPrice, duration)
  // Note: V2 removed private auction support (isPrivate, allowedBidder params)
  const createAuction = async (
    collectionAddress: string,
    tokenId: bigint,
    startingPrice: bigint,
    duration: bigint
  ) => {
    try {
      await ensureGravityChain()
      
      // Get NFT metadata before creating auction
      const { supabase } = await import('@/integrations/supabase/client')
      const { data: metadata } = await supabase
        .from('nft_metadata')
        .select('name, image_url')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
        .maybeSingle()
      
      const txHash = await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'createAuction',
        args: [collectionAddress as `0x${string}`, tokenId, startingPrice, duration],
        chain: gravityChain,
        account: address,
      })
      
      // Update nft_metadata with marketplace_contract for V1/V2 detection
      await supabase
        .from('nft_metadata')
        .update({ 
          marketplace_contract: MARKETPLACE_CONTRACT_ADDRESS.toLowerCase(),
          owner_address: MARKETPLACE_CONTRACT_ADDRESS.toLowerCase(),
          is_listed: true,
          seller_address: address?.toLowerCase(),
          last_synced_at: new Date().toISOString(),
        })
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
      
      // Record auction_start activity
      if (address) {
        // Get user_id for notification
        const { data: userData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', address.toLowerCase())
          .single()
        
        await supabase.from('activities').insert({
          user_id: userData?.id,
          activity_type: 'auction_start',
          from_address: address.toLowerCase(),
          seller_address: address.toLowerCase(),
          collection_address: collectionAddress.toLowerCase(),
          token_id: Number(tokenId),
          price: Number(startingPrice) / 1e18, // Starting bid price
          currency: 'G',
          transaction_hash: txHash,
          nft_name: metadata?.name,
          nft_image_url: metadata?.image_url
        })
      }
      
      toast({
        title: "Auction Created",
        description: "Your auction has been created successfully",
      })
    } catch (error: any) {
      DEBUG && console.error('Create auction error:', error)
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
      
      // Get NFT metadata before bidding
      const { supabase } = await import('@/integrations/supabase/client')
      const { data: metadata } = await supabase
        .from('nft_metadata')
        .select('name, image_url')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
        .maybeSingle()
      
      const txHash = await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'placeBid',
        args: [collectionAddress as `0x${string}`, tokenId],
        value: bidAmount,
        chain: gravityChain,
        account: address,
      })
      
      // Record bid activity
      if (address) {
        // Get bidder's user_id
        const { data: bidderData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', address.toLowerCase())
          .single()
        
        // Record bid for bidder's history
        await supabase.from('activities').insert({
          user_id: bidderData?.id,
          activity_type: 'bid',
          from_address: address.toLowerCase(),
          buyer_address: address.toLowerCase(),
          collection_address: collectionAddress.toLowerCase(),
          token_id: Number(tokenId),
          price: bidInG,
          currency: 'G',
          transaction_hash: txHash,
          nft_name: metadata?.name,
          nft_image_url: metadata?.image_url
        })
        
        // Notify auction owner about the bid
        const { data: auctionData } = await supabase
          .from('nft_metadata')
          .select('owner_address')
          .eq('collection_address', collectionAddress.toLowerCase())
          .eq('token_id', Number(tokenId))
          .single()
        
        if (auctionData?.owner_address && auctionData.owner_address !== address.toLowerCase()) {
          const { data: ownerData } = await supabase
            .from('users')
            .select('id')
            .eq('wallet_address', auctionData.owner_address.toLowerCase())
            .single()
          
          await supabase.from('activities').insert({
            user_id: ownerData?.id,
            activity_type: 'bid',
            from_address: address.toLowerCase(),
            to_address: auctionData.owner_address.toLowerCase(),
            seller_address: auctionData.owner_address.toLowerCase(),
            buyer_address: address.toLowerCase(),
            collection_address: collectionAddress.toLowerCase(),
            token_id: Number(tokenId),
            price: bidInG,
            currency: 'G',
            transaction_hash: txHash,
            nft_name: metadata?.name,
            nft_image_url: metadata?.image_url
          })
        }
      }
      
      toast({
        title: "Bid Placed",
        description: "Your bid has been placed successfully",
      })
    } catch (error: any) {
      DEBUG && console.error('Place bid error:', error)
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
      
      // Get auction info before ending
      const { supabase } = await import('@/integrations/supabase/client')
      
      // Get seller from marketplace_items (more reliable than nft_metadata)
      const { data: listingData } = await supabase
        .from('marketplace_items')
        .select('seller_wallet_address, price')
        .eq('contract_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
        .eq('is_active', true)
        .single()
      
      const sellerAddress = listingData?.seller_wallet_address
      const auctionPrice = listingData?.price || 0
      
      // Get NFT metadata
      const { data: metadata } = await supabase
        .from('nft_metadata')
        .select('name, image_url')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
        .maybeSingle()
      
      const txHash = await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'endAuction',
        args: [collectionAddress as `0x${string}`, tokenId],
        chain: gravityChain,
        account: address,
      })
      
      // Record auction sale activities if there's a valid price
      if (auctionPrice > 0 && sellerAddress && address) {
        // Calculate platform fee
        const platformFee = auctionPrice * 0.025
        
        // Record platform fee
        await supabase.from('platform_fees').insert({
          transaction_type: 'auction_sale',
          collection_address: collectionAddress.toLowerCase(),
          token_id: Number(tokenId),
          transaction_hash: txHash,
          fee_amount: platformFee,
          total_sale_amount: auctionPrice,
          seller_address: sellerAddress.toLowerCase(),
          buyer_address: address.toLowerCase(),
          currency: 'G'
        })
        
        // Record purchase activity for buyer
        await supabase.from('activities').insert({
          activity_type: 'purchase',
          from_address: sellerAddress.toLowerCase(),
          to_address: address.toLowerCase(),
          buyer_address: address.toLowerCase(),
          seller_address: sellerAddress.toLowerCase(),
          collection_address: collectionAddress.toLowerCase(),
          token_id: Number(tokenId),
          price: auctionPrice,
          currency: 'G',
          transaction_hash: txHash,
          nft_name: metadata?.name,
          nft_image_url: metadata?.image_url
        })
        
        // Record sale activity for seller (needed for statistics)
        await supabase.from('activities').insert({
          activity_type: 'sale',
          from_address: sellerAddress.toLowerCase(),
          to_address: address.toLowerCase(),
          buyer_address: address.toLowerCase(),
          seller_address: sellerAddress.toLowerCase(),
          collection_address: collectionAddress.toLowerCase(),
          token_id: Number(tokenId),
          price: auctionPrice,
          currency: 'G',
          transaction_hash: txHash,
          nft_name: metadata?.name,
          nft_image_url: metadata?.image_url
        })
        
        // Record auction_end activity (for seller notification)
        const { data: sellerUserData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', sellerAddress.toLowerCase())
          .single()
        
        await supabase.from('activities').insert({
          user_id: sellerUserData?.id,
          activity_type: 'auction_end',
          from_address: sellerAddress.toLowerCase(),
          to_address: address.toLowerCase(),
          buyer_address: address.toLowerCase(),
          seller_address: sellerAddress.toLowerCase(),
          collection_address: collectionAddress.toLowerCase(),
          token_id: Number(tokenId),
          price: auctionPrice,
          currency: 'G',
          transaction_hash: txHash,
          nft_name: metadata?.name,
          nft_image_url: metadata?.image_url
        })
      }
      
      toast({
        title: "Auction Ended",
        description: "Auction has been finalized",
      })
    } catch (error: any) {
      DEBUG && console.error('End auction error:', error)
      toast({
        title: "Failed to End Auction",
        description: error.message || "Failed to end auction",
        variant: "destructive",
      })
    }
  }

  const cancelAuction = async (collectionAddress: string, tokenId: bigint) => {
    try {
      const { supabase } = await import('@/integrations/supabase/client')
      
      // Check which marketplace the auction is on (V1 or V2)
      const { data: nftData } = await supabase
        .from('nft_metadata')
        .select('marketplace_contract')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
        .maybeSingle()
      
      // Determine which marketplace to use for cancellation
      const isV1Auction = nftData?.marketplace_contract?.toLowerCase() === MARKETPLACE_V1_CONTRACT_ADDRESS.toLowerCase()
      const marketplaceAddress = isV1Auction ? MARKETPLACE_V1_CONTRACT_ADDRESS : MARKETPLACE_CONTRACT_ADDRESS
      const marketplaceAbi = isV1Auction ? MARKETPLACE_V1_ABI : MARKETPLACE_ABI
      
      DEBUG && console.log('🔄 Cancel Auction - Marketplace Detection:', {
        collection: collectionAddress,
        tokenId: tokenId.toString(),
        storedMarketplace: nftData?.marketplace_contract,
        isV1Auction,
        usingMarketplace: marketplaceAddress
      })
      
      await writeContractAsync({
        abi: marketplaceAbi,
        address: marketplaceAddress as `0x${string}`,
        functionName: 'cancelAuction',
        args: [collectionAddress as `0x${string}`, tokenId],
        chain: gravityChain,
        account: address,
      })
      
      // Clear marketplace reference after successful cancellation
      await supabase
        .from('nft_metadata')
        .update({ 
          marketplace_contract: null,
          is_listed: false,
          last_synced_at: new Date().toISOString(),
        })
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
      
      toast({
        title: "Auction Cancelled",
        description: "Your auction has been cancelled",
      })
    } catch (error: any) {
      DEBUG && console.error('Cancel auction error:', error)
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
      DEBUG && console.error('Withdraw error:', error)
      toast({
        title: "Withdrawal Failed",
        description: error.message || "Failed to withdraw funds",
        variant: "destructive",
      })
    }
  }

  // V2: Offers System
  const makeOffer = async (collectionAddress: string, tokenId: bigint, offerPrice: bigint, duration: bigint) => {
    try {
      await ensureGravityChain()
      
      const offerInG = Number(offerPrice) / 1e18
      toast({
        title: "Making Offer",
        description: `Offering ${offerInG.toFixed(4)} G for this NFT`,
      })
      
      // Get NFT metadata
      const { supabase } = await import('@/integrations/supabase/client')
      const { data: metadata } = await supabase
        .from('nft_metadata')
        .select('name, image_url, owner_address')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
        .maybeSingle()
      
      const txHash = await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'makeOffer',
        args: [collectionAddress as `0x${string}`, tokenId, duration],
        value: offerPrice,
        chain: gravityChain,
        account: address,
      })
      
      // Record offer activities
      if (address) {
        // Get offerer's user_id
        const { data: offererData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', address.toLowerCase())
          .single()
        
        // Record for offerer's own activity history (they made an offer)
        await supabase.from('activities').insert({
          user_id: offererData?.id,
          activity_type: 'offer_made',
          from_address: address.toLowerCase(),
          collection_address: collectionAddress.toLowerCase(),
          token_id: Number(tokenId),
          price: offerInG,
          currency: 'G',
          transaction_hash: txHash,
          nft_name: metadata?.name,
          nft_image_url: metadata?.image_url
        })
        
        // Notify NFT owner about the offer
        if (metadata?.owner_address && metadata.owner_address !== address.toLowerCase()) {
          const { data: ownerData } = await supabase
            .from('users')
            .select('id')
            .eq('wallet_address', metadata.owner_address.toLowerCase())
            .single()
          
          await supabase.from('activities').insert({
            user_id: ownerData?.id,
            activity_type: 'offer_received',
            from_address: address.toLowerCase(),
            to_address: metadata.owner_address.toLowerCase(),
            collection_address: collectionAddress.toLowerCase(),
            token_id: Number(tokenId),
            price: offerInG,
            currency: 'G',
            transaction_hash: txHash,
            nft_name: metadata?.name,
            nft_image_url: metadata?.image_url
          })
        }
      }
      
      toast({
        title: "Offer Made",
        description: "Your offer has been placed successfully",
      })
    } catch (error: any) {
      DEBUG && console.error('Make offer error:', error)
      toast({
        title: "Offer Failed",
        description: error.message || "Failed to make offer",
        variant: "destructive",
      })
    }
  }

  const acceptOffer = async (collectionAddress: string, tokenId: bigint, offerIndex: bigint) => {
    try {
      await ensureGravityChain()
      
      toast({
        title: "Accepting Offer",
        description: "Processing your transaction...",
      })
      
      // Get NFT metadata before accepting
      const { supabase } = await import('@/integrations/supabase/client')
      const { data: metadata } = await supabase
        .from('nft_metadata')
        .select('name, image_url')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
        .maybeSingle()
      
      const txHash = await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'acceptOffer',
        args: [collectionAddress as `0x${string}`, tokenId, offerIndex],
        chain: gravityChain,
        account: address,
      })
      
      // Record offer accepted activities (seller gets notification)
      if (address) {
        const { data: sellerData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', address.toLowerCase())
          .single()
        
        await supabase.from('activities').insert({
          user_id: sellerData?.id,
          activity_type: 'offer_accepted',
          from_address: address.toLowerCase(),
          collection_address: collectionAddress.toLowerCase(),
          token_id: Number(tokenId),
          transaction_hash: txHash,
          nft_name: metadata?.name,
          nft_image_url: metadata?.image_url
        })
      }
      
      toast({
        title: "Offer Accepted",
        description: "You've successfully accepted the offer",
      })
    } catch (error: any) {
      DEBUG && console.error('Accept offer error:', error)
      toast({
        title: "Failed to Accept",
        description: error.shortMessage || error.message || "Failed to accept offer",
        variant: "destructive",
      })
    }
  }

  const cancelOffer = async (collectionAddress: string, tokenId: bigint, offerIndex: bigint) => {
    try {
      await ensureGravityChain()
      
      toast({
        title: "Cancelling Offer",
        description: "Processing your transaction...",
      })
      
      await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'cancelOffer',
        args: [collectionAddress as `0x${string}`, tokenId, offerIndex],
        chain: gravityChain,
        account: address,
      })
      
      toast({
        title: "Offer Cancelled",
        description: "Your offer has been cancelled and refunded",
      })
    } catch (error: any) {
      DEBUG && console.error('Cancel offer error:', error)
      toast({
        title: "Cancellation Failed",
        description: error.shortMessage || error.message || "Failed to cancel offer",
        variant: "destructive",
      })
    }
  }

  // V2: Collection-Wide Offers
  const makeCollectionOffer = async (collectionAddress: string, quantity: bigint, offerPrice: bigint, duration: bigint) => {
    try {
      await ensureGravityChain()
      
      const offerInG = Number(offerPrice) / 1e18
      toast({
        title: "Making Collection Offer",
        description: `Offering ${offerInG.toFixed(4)} G for ${quantity} NFTs from this collection`,
      })
      
      await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'makeCollectionOffer',
        args: [collectionAddress as `0x${string}`, quantity, duration],
        value: offerPrice,
        chain: gravityChain,
        account: address,
      })
      toast({
        title: "Collection Offer Made",
        description: "Your collection offer is now active",
      })
    } catch (error: any) {
      DEBUG && console.error('Make collection offer error:', error)
      toast({
        title: "Offer Failed",
        description: error.message || "Failed to make collection offer",
        variant: "destructive",
      })
    }
  }

  const acceptCollectionOffer = async (collectionAddress: string, tokenId: bigint, offerIndex: bigint) => {
    try {
      await ensureGravityChain()
      
      await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'acceptCollectionOffer',
        args: [collectionAddress as `0x${string}`, tokenId, offerIndex],
        chain: gravityChain,
        account: address,
      })
      toast({
        title: "Collection Offer Accepted",
        description: "You've successfully sold your NFT",
      })
    } catch (error: any) {
      DEBUG && console.error('Accept collection offer error:', error)
      toast({
        title: "Failed to Accept",
        description: error.message || "Failed to accept collection offer",
        variant: "destructive",
      })
    }
  }

  const cancelCollectionOffer = async (collectionAddress: string, offerIndex: bigint) => {
    try {
      await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'cancelCollectionOffer',
        args: [collectionAddress as `0x${string}`, offerIndex],
        chain: gravityChain,
        account: address,
      })
      toast({
        title: "Collection Offer Cancelled",
        description: "Your offer has been cancelled and refunded",
      })
    } catch (error: any) {
      DEBUG && console.error('Cancel collection offer error:', error)
      toast({
        title: "Cancellation Failed",
        description: error.message || "Failed to cancel collection offer",
        variant: "destructive",
      })
    }
  }

  // V2: Royalty Splitting
  const configureRoyaltySplit = async (
    collectionAddress: string,
    tokenId: bigint,
    recipients: string[],
    shares: bigint[]
  ) => {
    try {
      await ensureGravityChain()
      
      await writeContractAsync({
        abi: MARKETPLACE_ABI,
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        functionName: 'configureRoyaltySplit',
        args: [collectionAddress as `0x${string}`, tokenId, recipients as `0x${string}`[], shares],
        chain: gravityChain,
        account: address,
      })
      toast({
        title: "Royalty Split Configured",
        description: "Multiple creators will now receive royalty payments",
      })
    } catch (error: any) {
      DEBUG && console.error('Configure royalty split error:', error)
      toast({
        title: "Configuration Failed",
        description: error.message || "Failed to configure royalty split",
        variant: "destructive",
      })
    }
  }

  // Approve marketplace to transfer NFTs (ERC721 setApprovalForAll)
  const approveForMarketplace = async (collectionAddress: string, tokenId: bigint) => {
    try {
      await ensureGravityChain()
      
      const ERC721_APPROVAL_ABI = [
        {
          inputs: [
            { name: "operator", type: "address" },
            { name: "approved", type: "bool" }
          ],
          name: "setApprovalForAll",
          outputs: [],
          stateMutability: "nonpayable",
          type: "function",
        },
      ] as const
      
      await writeContractAsync({
        abi: ERC721_APPROVAL_ABI,
        address: collectionAddress as `0x${string}`,
        functionName: 'setApprovalForAll',
        args: [MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`, true],
        chain: gravityChain,
        account: address,
      })
      
      toast({
        title: "Approval Granted",
        description: "Marketplace can now transfer your NFTs from this collection",
      })
    } catch (error: any) {
      DEBUG && console.error('Approval error:', error)
      toast({
        title: "Approval Failed",
        description: error.shortMessage || error.message || "Failed to approve marketplace",
        variant: "destructive",
      })
      throw error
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
    // V2 Features
    makeOffer,
    acceptOffer,
    cancelOffer,
    makeCollectionOffer,
    acceptCollectionOffer,
    cancelCollectionOffer,
    configureRoyaltySplit,
    approveForMarketplace,
    pendingWithdrawal,
    isPending,
    isConfirming,
    isConfirmed,
  }
}
