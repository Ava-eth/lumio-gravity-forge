import { useState, useEffect } from 'react'
import { useWriteContract, useWaitForTransactionReceipt, useAccount, useReadContract, useSwitchChain } from 'wagmi'
import { useQueryClient } from '@tanstack/react-query'
import { gravityChain } from '@/config/wagmi'
import { monadChain } from '@/config/chains'
import { useToast } from '@/components/ui/use-toast'
import { 
  MARKETPLACE_CONTRACT_ADDRESS, 
  MARKETPLACE_ABI,
  MARKETPLACE_V1_CONTRACT_ADDRESS,
  MARKETPLACE_V1_ABI,
  getMarketplaceConfigForChain,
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

  // Determine current chain context
  const isMonad = chain?.id === monadChain.id;
  const currentChainConfig = getMarketplaceConfigForChain(chain?.id as number | undefined);
  const currentChain = isMonad ? monadChain : gravityChain;
  const currentCurrency = currentChainConfig.nativeCurrency;
  const currentMarketplaceAddress = currentChainConfig.address;
  const currentMarketplaceAbi = currentChainConfig.abi;

  // Read pending withdrawals
  const { data: pendingAmount } = useReadContract({
    address: currentMarketplaceAddress,
    abi: currentMarketplaceAbi,
    functionName: 'pendingWithdrawals',
    args: address ? [address] : undefined,
  })

  useEffect(() => {
    if (pendingAmount) {
      setPendingWithdrawal(pendingAmount as bigint)
    }
  }, [pendingAmount])

  // Helper function to ensure user is on a supported chain (Gravity or Monad)
  const ensureSupportedChain = async () => {
    const supportedChainIds: number[] = [gravityChain.id, monadChain.id];
    if (chain?.id && !supportedChainIds.includes(chain.id as number)) {
      toast({
        title: "Switching Network",
        description: "Please approve the network switch to a supported chain",
      })
      try {
        await switchChainAsync({ chainId: gravityChain.id })
      } catch (error: any) {
        toast({
          title: "Network Switch Required",
          description: "You must be on Gravity or Monad chain to perform this action",
          variant: "destructive",
        })
        throw new Error("Network switch required")
      }
    }
  }

  // Get the marketplace config for the NFT's chain (check DB or use current chain)
  const getMarketplaceForNFT = async (collectionAddress: string, tokenId: bigint) => {
    const { supabase } = await import('@/integrations/supabase/client')
    
    // Check nft_metadata for chain_id and marketplace_contract
    const { data: nftData } = await supabase
      .from('nft_metadata')
      .select('marketplace_contract, chain_id')
      .eq('collection_address', collectionAddress.toLowerCase())
      .eq('token_id', Number(tokenId))
      .maybeSingle()
    
    // Determine if V1 listing (only possible on Gravity)
    const isV1Listing = nftData?.marketplace_contract?.toLowerCase() === MARKETPLACE_V1_CONTRACT_ADDRESS.toLowerCase()
    
    if (isV1Listing) {
      return {
        address: MARKETPLACE_V1_CONTRACT_ADDRESS as `0x${string}`,
        abi: MARKETPLACE_V1_ABI,
        chain: gravityChain,
        currency: 'G',
        isV1: true,
      }
    }
    
    // Use the NFT's chain_id if available, otherwise use current chain
    const nftChainId = nftData?.chain_id || chain?.id || gravityChain.id;
    const config = getMarketplaceConfigForChain(nftChainId);
    const targetChain = nftChainId === monadChain.id ? monadChain : gravityChain;
    
    return {
      address: config.address,
      abi: config.abi,
      chain: targetChain,
      currency: config.nativeCurrency,
      isV1: false,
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
      // Resolve the NFT's native chain (Gravity / Monad) so we hit the right marketplace
      const target = await getMarketplaceForNFT(collectionAddress, tokenId)
      const targetChain = target.chain
      const targetMarketplaceAddress = target.address
      const targetMarketplaceAbi = target.abi
      const targetCurrency = target.currency

      // Auto-switch wallet to the NFT's chain if needed
      if (chain?.id !== targetChain.id) {
        try {
          await switchChainAsync({ chainId: targetChain.id })
        } catch (e) {
          toast({
            title: "Network Switch Required",
            description: `Please switch to ${targetChain.name} to list this NFT`,
            variant: "destructive",
          })
          throw e
        }
      }

      DEBUG && console.log('🏷️ LIST NFT DEBUG - ACTUAL CONTRACT CALL:', {
        collectionAddress,
        tokenId: tokenId.toString(),
        priceInWei: price.toString(),
        priceInNative: (Number(price) / 1e18).toFixed(6),
        chain: targetChain.name,
        marketplace: targetMarketplaceAddress,
      })

      const txHash = await writeContractAsync({
        abi: targetMarketplaceAbi,
        address: targetMarketplaceAddress,
        functionName: 'listNFT',
        args: [collectionAddress as `0x${string}`, tokenId, price, isPrivate, allowedBuyer as `0x${string}`],
        chain: targetChain,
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
      
      await supabase
        .from('nft_metadata')
        .update({ 
          seller_address: address?.toLowerCase(),
          owner_address: targetMarketplaceAddress.toLowerCase(),
          is_listed: true,
          price: Number(price) / 1e18,
          marketplace_contract: targetMarketplaceAddress.toLowerCase(),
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
      
      // Upsert into marketplace_items so it appears in recent listings (multi-chain aware)
      try {
        await (supabase as any).from('marketplace_items').upsert({
          contract_address: collectionAddress.toLowerCase(),
          token_id: Number(tokenId),
          seller_wallet_address: address?.toLowerCase(),
          price: Number(price) / 1e18,
          currency: targetCurrency,
          listing_type: 'fixed_price',
          is_active: true,
          chain_id: targetChain.id,
          marketplace_contract: targetMarketplaceAddress.toLowerCase(),
          transaction_hash: txHash,
        }, { onConflict: 'contract_address,token_id' });
      } catch (e) {
        DEBUG && console.warn('marketplace_items upsert failed (non-fatal):', e);
      }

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
        currency: targetCurrency,
        transaction_hash: txHash,
        title: '📝 Listed for Sale',
        message: metadata?.name ? `${metadata.name} is now listed` : 'Your NFT is now listed',
        data_source: 'blockchain',
      })
      
      // Invalidate all caches to trigger refresh
      if (address) {
        queryClient.invalidateQueries({ 
          queryKey: ['wallet-nfts-metadata', address.toLowerCase()] 
        })
        queryClient.invalidateQueries({ 
          queryKey: ['all-marketplace-listings-optimized'] 
        })
        queryClient.invalidateQueries({ queryKey: ['recent-listings-v3-multichain'] })
        await nftCache.invalidateWallet(address)
      }
      
      toast({
        title: "NFT Listed",
        description: `Your NFT has been listed on the ${targetChain.name} marketplace`,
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
      const userAddress = address
      
      const marketplace = await getMarketplaceForNFT(collectionAddress, tokenId)
      
      DEBUG && console.log('🔄 Delist NFT - Marketplace Detection:', {
        collection: collectionAddress,
        tokenId: tokenId.toString(),
        isV1: marketplace.isV1,
        usingMarketplace: marketplace.address,
        chain: marketplace.chain.name,
        chainId: marketplace.chain.id,
      })

      // Delisting must be signed on the NFT's native chain. Without an explicit
      // switch some wallets simulate the Monad call on the currently connected
      // chain and surface it as a generic simulation failure.
      if (chain?.id !== marketplace.chain.id) {
        try {
          await switchChainAsync({ chainId: marketplace.chain.id })
        } catch (e) {
          toast({
            title: "Network Switch Required",
            description: `Please switch to ${marketplace.chain.name} to delist this NFT`,
            variant: "destructive",
          })
          throw e
        }
      }
      
      // ✅ VALIDATION: Check on-chain state before calling delist
      const { readContract } = await import('wagmi/actions')
      const { config } = await import('@/config/wagmi')
      const { supabase } = await import('@/integrations/supabase/client')
      
      try {
        // Check if NFT is actually in marketplace contract
        const nftOwner = (await readContract(config, {
          address: collectionAddress as `0x${string}`,
          abi: [{
            inputs: [{ name: 'tokenId', type: 'uint256' }],
            name: 'ownerOf',
            outputs: [{ name: '', type: 'address' }],
            stateMutability: 'view',
            type: 'function'
          }],
          functionName: 'ownerOf',
          args: [tokenId],
          chainId: marketplace.chain.id,
        } as any)) as string
        
        // Get seller from database (real owner)
        const { data: nftData } = await supabase
          .from('nft_metadata')
          .select('seller_address, owner_address, is_listed')
          .eq('collection_address', collectionAddress.toLowerCase())
          .eq('token_id', Number(tokenId))
          .maybeSingle()

        const listing = (await readContract(config, {
          address: marketplace.address,
          abi: marketplace.abi,
          functionName: 'listings',
          args: [collectionAddress as `0x${string}`, tokenId],
          chainId: marketplace.chain.id,
        } as any)) as readonly any[]

        const onChainSeller = listing?.[2] as string | undefined
        const isActiveOnChain = Boolean(listing?.[4])
        
        DEBUG && console.log('🔍 Delist Validation:', {
          nftOwner,
          marketplaceAddress: marketplace.address,
          isInMarketplace: nftOwner.toLowerCase() === marketplace.address.toLowerCase(),
          dbSellerAddress: nftData?.seller_address,
          dbOwnerAddress: nftData?.owner_address,
          dbIsListed: nftData?.is_listed,
          onChainSeller,
          isActiveOnChain,
          currentUser: userAddress?.toLowerCase(),
        })

        if (!isActiveOnChain) {
          await supabase
            .from('nft_metadata')
            .update({ 
              is_listed: false,
              seller_address: null,
              marketplace_contract: null,
              last_synced_at: new Date().toISOString(),
            })
            .eq('collection_address', collectionAddress.toLowerCase())
            .eq('token_id', Number(tokenId))

          await supabase
            .from('marketplace_items')
            .update({
              is_active: false,
              updated_at: new Date().toISOString(),
            })
            .eq('contract_address', collectionAddress.toLowerCase())
            .eq('token_id', Number(tokenId))

          throw new Error('NFT is not actively listed on-chain. Database has been synced.')
        }
        
        // Check if NFT is in marketplace contract
        if (nftOwner.toLowerCase() !== marketplace.address.toLowerCase()) {
          // NFT is not in marketplace - sync database
          await supabase
            .from('nft_metadata')
            .update({ 
              is_listed: false,
              seller_address: null,
              marketplace_contract: null,
              owner_address: nftOwner.toLowerCase(),
              last_synced_at: new Date().toISOString(),
            })
            .eq('collection_address', collectionAddress.toLowerCase())
            .eq('token_id', Number(tokenId))
          
          // Also update marketplace_items
          await supabase
            .from('marketplace_items')
            .update({
              is_active: false,
              updated_at: new Date().toISOString(),
            })
            .eq('contract_address', collectionAddress.toLowerCase())
            .eq('token_id', Number(tokenId))
          
          throw new Error('NFT is not listed on the marketplace. Database has been synced.')
        }
        
        // Check if current user is the seller (real owner)
        if (userAddress) {
          const expectedSeller = onChainSeller || nftData?.seller_address
          if (expectedSeller && expectedSeller.toLowerCase() !== userAddress.toLowerCase()) {
            throw new Error(`You are not the seller of this NFT. Seller: ${expectedSeller}`)
          }
        }
      } catch (validationError: any) {
        DEBUG && console.error('❌ Delist validation failed:', validationError)
        throw validationError
      }
      
      const txHash = await writeContractAsync({
        abi: marketplace.abi,
        address: marketplace.address,
        functionName: 'delistNFT',
        args: [collectionAddress as `0x${string}`, tokenId],
        chain: marketplace.chain,
        account: address,
      })
      
      // Wait for on-chain state to reflect delist to avoid race conditions
      // Some wallets/providers return tx hash before the chain state is updated,
      // so poll the marketplace's listing slot until it's inactive.
      let seenDelistOnChain = false
      try {
        const { readContract } = await import('wagmi/actions')
        const { config } = await import('@/config/wagmi')

        const maxAttempts = 40
        const delayMs = 3000
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
          try {
            const listing = await readContract(config, {
              address: marketplace.address,
              abi: marketplace.abi,
              functionName: 'listings',
              args: [collectionAddress as `0x${string}`, tokenId],
              chainId: marketplace.chain.id,
            } as any) as readonly any[]

            const isActiveOnChain = Boolean(listing?.[4])
            if (!isActiveOnChain) {
              seenDelistOnChain = true
              break
            }
          } catch (e) {
            // readContract can fail transiently; ignore and retry
            DEBUG && console.warn('readContract listing check failed, retrying', e)
          }
          await new Promise((res) => setTimeout(res, delayMs))
        }
      } catch (e) {
        DEBUG && console.warn('Delist on-chain confirmation loop failed setup:', e)
      }

      // Sync ownership back to user after we observed the delist on-chain (or timed out)
      if (userAddress) {
        const { supabase } = await import('@/integrations/supabase/client')

        // Update nft_metadata
        await supabase
          .from('nft_metadata')
          .update({ 
            owner_address: userAddress.toLowerCase(),
            is_listed: false,
            price: null,
            marketplace_contract: null,
            seller_address: null,
            last_synced_at: new Date().toISOString(),
          })
          .eq('collection_address', collectionAddress.toLowerCase())
          .eq('token_id', Number(tokenId))

        // Deactivate marketplace_items entry
        await supabase
          .from('marketplace_items')
          .update({
            is_active: false,
            updated_at: new Date().toISOString(),
          })
          .eq('contract_address', collectionAddress.toLowerCase())
          .eq('token_id', Number(tokenId))

        // Deactivate external_marketplace_items entry if exists
        await supabase
          .from('external_marketplace_items')
          .update({
            is_active: false,
            listing_status: 'cancelled',
            updated_at: new Date().toISOString(),
          })
          .eq('collection_address', collectionAddress.toLowerCase())
          .eq('token_id', String(tokenId))

        // Invalidate caches
        queryClient.invalidateQueries({ 
          queryKey: ['wallet-nfts-metadata', userAddress.toLowerCase()] 
        })
        queryClient.invalidateQueries({ 
          queryKey: ['user-nfts-enriched-fast', userAddress.toLowerCase()] 
        })
        queryClient.invalidateQueries({ 
          queryKey: ['user-marketplace-listings', userAddress.toLowerCase()] 
        })
        queryClient.invalidateQueries({ 
          queryKey: ['all-marketplace-listings-optimized'] 
        })
        queryClient.invalidateQueries({ 
          queryKey: ['recent-listings-v3-multichain'] 
        })
        await nftCache.invalidateWallet(userAddress)

        DEBUG && console.log('✅ Delist complete - updated nft_metadata and marketplace_items (on-chain seen:', seenDelistOnChain, ')')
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
      await ensureSupportedChain()
      
      const marketplace = await getMarketplaceForNFT(collectionAddress, tokenId)
      
      DEBUG && console.log('🔍 BUY NFT DEBUG:', {
        collectionAddress,
        tokenId: tokenId.toString(),
        priceInWei: price.toString(),
        marketplace: marketplace.address,
        chain: marketplace.chain.name,
        currency: marketplace.currency,
      })
      
      const priceInNative = Number(price) / 1e18
      const platformFeeAmount = priceInNative * 0.025
      const sellerReceives = priceInNative - platformFeeAmount

      toast({
        title: "Confirm Purchase",
        description: `Total: ${priceInNative.toFixed(4)} ${marketplace.currency}. Seller receives ${sellerReceives.toFixed(4)} ${marketplace.currency}, Platform fee ${platformFeeAmount.toFixed(4)} ${marketplace.currency} (2.5%).`,
      })
      
      const txHash = await writeContractAsync({
        abi: marketplace.abi,
        address: marketplace.address,
        functionName: 'buyNFT',
        args: [collectionAddress as `0x${string}`, tokenId],
        value: price,
        chain: marketplace.chain,
        account: address,
      })
      
      // Update database after successful purchase
      if (address) {
        const { supabase } = await import('@/integrations/supabase/client')
        
        // Get seller address from marketplace_items
        const { data: listingData } = await supabase
          .from('marketplace_items')
          .select('seller_wallet_address')
          .eq('contract_address', collectionAddress.toLowerCase())
          .eq('token_id', Number(tokenId))
          .eq('is_active', true)
          .single()
        
        let sellerAddress = listingData?.seller_wallet_address
        
        if (!sellerAddress || sellerAddress === '0x0000000000000000000000000000000000000000') {
          const { data: metaData } = await supabase
            .from('nft_metadata')
            .select('seller_address')
            .eq('collection_address', collectionAddress.toLowerCase())
            .eq('token_id', Number(tokenId))
            .single()
          
          if (metaData?.seller_address && 
              metaData.seller_address !== MARKETPLACE_CONTRACT_ADDRESS.toLowerCase() &&
              metaData.seller_address !== MARKETPLACE_V1_CONTRACT_ADDRESS.toLowerCase() &&
              metaData.seller_address !== currentMarketplaceAddress.toLowerCase()) {
            sellerAddress = metaData.seller_address
          }
        }
        
        if (!sellerAddress || sellerAddress === '0x0000000000000000000000000000000000000000') {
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
        
        // Update NFT ownership
        await supabase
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
        
        // Ensure buyer exists in users table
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
        
        // Ensure seller exists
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
          
          // Record platform fee
          const platformFee = priceInNative * 0.025
          
          await supabase.from('platform_fees').insert({
            transaction_type: 'marketplace_sale',
            collection_address: collectionAddress.toLowerCase(),
            token_id: Number(tokenId),
            transaction_hash: txHash,
            fee_amount: platformFee,
            total_sale_amount: priceInNative,
            seller_address: sellerAddress.toLowerCase(),
            buyer_address: address.toLowerCase(),
            currency: marketplace.currency
          })
          
          // Get buyer's user_id for notification
          const { data: buyerUserData } = await supabase
            .from('users')
            .select('id')
            .eq('wallet_address', address.toLowerCase())
            .single()
          
          // Record purchase activity for buyer
          await supabase.from('activities').insert({
            user_id: buyerUserData?.id,
            activity_type: 'purchase',
            from_address: sellerAddress.toLowerCase(),
            to_address: address.toLowerCase(),
            buyer_address: address.toLowerCase(),
            seller_address: sellerAddress.toLowerCase(),
            collection_address: collectionAddress.toLowerCase(),
            token_id: Number(tokenId),
            price: priceInNative,
            currency: marketplace.currency,
            transaction_hash: txHash,
            nft_name: metadata?.name,
            nft_image_url: metadata?.image_url
          })
          
          // Get seller's user_id for notification
          const { data: sellerUserData } = await supabase
            .from('users')
            .select('id')
            .eq('wallet_address', sellerAddress.toLowerCase())
            .single()
          
          // Record sale activity for seller
          await supabase.from('activities').insert({
            user_id: sellerUserData?.id,
            activity_type: 'sale',
            from_address: sellerAddress.toLowerCase(),
            to_address: address.toLowerCase(),
            buyer_address: address.toLowerCase(),
            seller_address: sellerAddress.toLowerCase(),
            collection_address: collectionAddress.toLowerCase(),
            token_id: Number(tokenId),
            price: priceInNative,
            currency: marketplace.currency,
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
      DEBUG && console.error('Buy NFT error:', error)
      toast({
        title: "Purchase Failed",
        description: error.message || "Failed to buy NFT",
        variant: "destructive",
      })
    }
  }

  // V2 Marketplace: createAuction
  const createAuction = async (
    collectionAddress: string,
    tokenId: bigint,
    startingPrice: bigint,
    duration: bigint
  ) => {
    try {
      await ensureSupportedChain()
      
      const { supabase } = await import('@/integrations/supabase/client')
      const { data: metadata } = await supabase
        .from('nft_metadata')
        .select('name, image_url')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
        .maybeSingle()
      
      const txHash = await writeContractAsync({
        abi: currentMarketplaceAbi,
        address: currentMarketplaceAddress,
        functionName: 'createAuction',
        args: [collectionAddress as `0x${string}`, tokenId, startingPrice, duration],
        chain: currentChain,
        account: address,
      })
      
      // Update nft_metadata
      await supabase
        .from('nft_metadata')
        .update({ 
          marketplace_contract: currentMarketplaceAddress.toLowerCase(),
          owner_address: currentMarketplaceAddress.toLowerCase(),
          is_listed: true,
          seller_address: address?.toLowerCase(),
          last_synced_at: new Date().toISOString(),
        })
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
      
      // Record auction_start activity
      if (address) {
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
          price: Number(startingPrice) / 1e18,
          currency: currentCurrency,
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
      await ensureSupportedChain()
      
      const marketplace = await getMarketplaceForNFT(collectionAddress, tokenId)
      const bidInNative = Number(bidAmount) / 1e18
      const platformFeeAmount = bidInNative * 0.025

      toast({
        title: "Placing Bid",
        description: `Bidding ${bidInNative.toFixed(4)} ${marketplace.currency}. If you win: Platform fee: ${platformFeeAmount.toFixed(4)} ${marketplace.currency} (2.5%) + collection royalty will be deducted.`,
      })
      
      const { supabase } = await import('@/integrations/supabase/client')
      const { data: metadata } = await supabase
        .from('nft_metadata')
        .select('name, image_url')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
        .maybeSingle()
      
      const txHash = await writeContractAsync({
        abi: marketplace.abi,
        address: marketplace.address,
        functionName: 'placeBid',
        args: [collectionAddress as `0x${string}`, tokenId],
        value: bidAmount,
        chain: marketplace.chain,
        account: address,
      })
      
      // Record bid activity
      if (address) {
        const { data: bidderData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', address.toLowerCase())
          .single()
        
        await supabase.from('activities').insert({
          user_id: bidderData?.id,
          activity_type: 'bid',
          from_address: address.toLowerCase(),
          buyer_address: address.toLowerCase(),
          collection_address: collectionAddress.toLowerCase(),
          token_id: Number(tokenId),
          price: bidInNative,
          currency: marketplace.currency,
          transaction_hash: txHash,
          nft_name: metadata?.name,
          nft_image_url: metadata?.image_url
        })
        
        // Notify auction owner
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
            price: bidInNative,
            currency: marketplace.currency,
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
      await ensureSupportedChain()
      
      const marketplace = await getMarketplaceForNFT(collectionAddress, tokenId)
      const { supabase } = await import('@/integrations/supabase/client')
      
      const { data: listingData } = await supabase
        .from('marketplace_items')
        .select('seller_wallet_address, price')
        .eq('contract_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
        .eq('is_active', true)
        .single()
      
      const sellerAddress = listingData?.seller_wallet_address
      const auctionPrice = listingData?.price || 0
      
      const { data: metadata } = await supabase
        .from('nft_metadata')
        .select('name, image_url')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
        .maybeSingle()
      
      const txHash = await writeContractAsync({
        abi: marketplace.abi,
        address: marketplace.address,
        functionName: 'endAuction',
        args: [collectionAddress as `0x${string}`, tokenId],
        chain: marketplace.chain,
        account: address,
      })
      
      // Record auction sale activities
      if (auctionPrice > 0 && sellerAddress && address) {
        const platformFee = auctionPrice * 0.025
        
        await supabase.from('platform_fees').insert({
          transaction_type: 'auction_sale',
          collection_address: collectionAddress.toLowerCase(),
          token_id: Number(tokenId),
          transaction_hash: txHash,
          fee_amount: platformFee,
          total_sale_amount: auctionPrice,
          seller_address: sellerAddress.toLowerCase(),
          buyer_address: address.toLowerCase(),
          currency: marketplace.currency
        })
        
        await supabase.from('activities').insert({
          activity_type: 'purchase',
          from_address: sellerAddress.toLowerCase(),
          to_address: address.toLowerCase(),
          buyer_address: address.toLowerCase(),
          seller_address: sellerAddress.toLowerCase(),
          collection_address: collectionAddress.toLowerCase(),
          token_id: Number(tokenId),
          price: auctionPrice,
          currency: marketplace.currency,
          transaction_hash: txHash,
          nft_name: metadata?.name,
          nft_image_url: metadata?.image_url
        })
        
        await supabase.from('activities').insert({
          activity_type: 'sale',
          from_address: sellerAddress.toLowerCase(),
          to_address: address.toLowerCase(),
          buyer_address: address.toLowerCase(),
          seller_address: sellerAddress.toLowerCase(),
          collection_address: collectionAddress.toLowerCase(),
          token_id: Number(tokenId),
          price: auctionPrice,
          currency: marketplace.currency,
          transaction_hash: txHash,
          nft_name: metadata?.name,
          nft_image_url: metadata?.image_url
        })
        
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
          currency: marketplace.currency,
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
      const marketplace = await getMarketplaceForNFT(collectionAddress, tokenId)
      const { supabase } = await import('@/integrations/supabase/client')
      
      await writeContractAsync({
        abi: marketplace.abi,
        address: marketplace.address,
        functionName: 'cancelAuction',
        args: [collectionAddress as `0x${string}`, tokenId],
        chain: marketplace.chain,
        account: address,
      })
      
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
        abi: currentMarketplaceAbi,
        address: currentMarketplaceAddress,
        functionName: 'withdrawPending',
        chain: currentChain,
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
      await ensureSupportedChain()
      
      const offerInNative = Number(offerPrice) / 1e18
      toast({
        title: "Making Offer",
        description: `Offering ${offerInNative.toFixed(4)} ${currentCurrency} for this NFT`,
      })
      
      const { supabase } = await import('@/integrations/supabase/client')
      const { data: metadata } = await supabase
        .from('nft_metadata')
        .select('name, image_url, owner_address')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
        .maybeSingle()
      
      const txHash = await writeContractAsync({
        abi: currentMarketplaceAbi,
        address: currentMarketplaceAddress,
        functionName: 'makeOffer',
        args: [collectionAddress as `0x${string}`, tokenId, duration],
        value: offerPrice,
        chain: currentChain,
        account: address,
      })
      
      if (address) {
        const { data: offererData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', address.toLowerCase())
          .single()
        
        await supabase.from('activities').insert({
          user_id: offererData?.id,
          activity_type: 'offer_made',
          from_address: address.toLowerCase(),
          collection_address: collectionAddress.toLowerCase(),
          token_id: Number(tokenId),
          price: offerInNative,
          currency: currentCurrency,
          transaction_hash: txHash,
          nft_name: metadata?.name,
          nft_image_url: metadata?.image_url
        })
        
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
            price: offerInNative,
            currency: currentCurrency,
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
      await ensureSupportedChain()
      
      const { supabase } = await import('@/integrations/supabase/client')
      const { data: metadata } = await supabase
        .from('nft_metadata')
        .select('name, image_url')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
        .maybeSingle()
      
      const txHash = await writeContractAsync({
        abi: currentMarketplaceAbi,
        address: currentMarketplaceAddress,
        functionName: 'acceptOffer',
        args: [collectionAddress as `0x${string}`, tokenId, offerIndex],
        chain: currentChain,
        account: address,
      })
      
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
      await ensureSupportedChain()
      
      await writeContractAsync({
        abi: currentMarketplaceAbi,
        address: currentMarketplaceAddress,
        functionName: 'cancelOffer',
        args: [collectionAddress as `0x${string}`, tokenId, offerIndex],
        chain: currentChain,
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
      await ensureSupportedChain()
      
      const offerInNative = Number(offerPrice) / 1e18
      toast({
        title: "Making Collection Offer",
        description: `Offering ${offerInNative.toFixed(4)} ${currentCurrency} for ${quantity} NFTs from this collection`,
      })
      
      await writeContractAsync({
        abi: currentMarketplaceAbi,
        address: currentMarketplaceAddress,
        functionName: 'makeCollectionOffer',
        args: [collectionAddress as `0x${string}`, quantity, duration],
        value: offerPrice,
        chain: currentChain,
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
      await ensureSupportedChain()
      
      await writeContractAsync({
        abi: currentMarketplaceAbi,
        address: currentMarketplaceAddress,
        functionName: 'acceptCollectionOffer',
        args: [collectionAddress as `0x${string}`, tokenId, offerIndex],
        chain: currentChain,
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
        abi: currentMarketplaceAbi,
        address: currentMarketplaceAddress,
        functionName: 'cancelCollectionOffer',
        args: [collectionAddress as `0x${string}`, offerIndex],
        chain: currentChain,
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
      await ensureSupportedChain()
      
      await writeContractAsync({
        abi: currentMarketplaceAbi,
        address: currentMarketplaceAddress,
        functionName: 'configureRoyaltySplit',
        args: [collectionAddress as `0x${string}`, tokenId, recipients as `0x${string}`[], shares],
        chain: currentChain,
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
    pendingWithdrawal,
    isPending,
    isConfirming,
    isConfirmed,
  }
}
