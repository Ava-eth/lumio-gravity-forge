import { useWriteContract, useWaitForTransactionReceipt, useAccount, useConfig } from 'wagmi';
import { useState } from 'react';
import { parseEther } from 'viem';
import { getPublicClient } from 'wagmi/actions';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { OPEN_MARKET_CONFIG } from '@/config/contracts';
import { gravityChain } from '@/config/wagmi';
import { supabase } from '@/integrations/supabase/client';

const DEBUG = import.meta.env.DEV && false;

/**
 * Hook for Open Marketplace contract (TheOpenMarket - for external/public NFT collections)
 * - Platform Fee: 5% (on sales, bids, and auctions)
 * - Listing Fee: 2 G (paid upfront when listing)
 * - Uses list ID-based system (different from Main Marketplace)
 * - Contract: TheOpenMarket at 0x8Aa4264b11dDceb272DE50CE5792D3B299845184
 * - Functions: listItem (with 2G fee), buyItem, makeOffer, acceptOffer, cancelListing
 * 
 * NOTE: This marketplace uses a list ID system, so buy/offer operations require the listId
 * which must be obtained from marketplace listings query.
 */
export function useOpenMarketplace() {
  const { toast } = useToast();
  const { address } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const queryClient = useQueryClient();
  const config = useConfig();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();

  const { isLoading: isConfirming } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  const isPending = isConfirming;

  /**
   * List an NFT on Open Marketplace
   * @param nftAddress - Collection contract address
   * @param tokenId - Token ID
   * @param priceInWei - Listing price in wei (use parseEther(priceString) before calling)
   * @param durationDays - Number of days until listing expires (default: 30)
   */
  const listItem = async (
    nftAddress: string,
    tokenId: bigint,
    priceInWei: bigint,
    durationDays: number = 30
  ) => {
    try {
      const listingFee = parseEther('2'); // 2 G listing fee (updated from 5G)
      
      // Calculate expiration timestamp (current time + duration in seconds)
      const expiresAt = BigInt(Math.floor(Date.now() / 1000) + (durationDays * 24 * 60 * 60));
      
      // For ERC721, amount is always 1, payToken is 0x0 for native token (G)
      const payToken = '0x0000000000000000000000000000000000000000';
      const amount = BigInt(1);

      DEBUG && console.log('Listing on Open Marketplace:', {
        nftAddress,
        tokenId: tokenId.toString(),
        payToken,
        pricePerUnit: priceInWei.toString(),
        amount: amount.toString(),
        expiresAt: expiresAt.toString(),
        listingFee: listingFee.toString(),
        durationDays
      });

      const hash = await writeContractAsync({
        address: OPEN_MARKET_CONFIG.address as `0x${string}`,
        abi: OPEN_MARKET_CONFIG.abi,
        functionName: 'listItem',
        args: [nftAddress as `0x${string}`, tokenId, payToken as `0x${string}`, priceInWei, amount, expiresAt],
        value: listingFee, // Pay 2 G listing fee
        account: address as `0x${string}`,
        chain: gravityChain,
      });

      setTxHash(hash);

      toast({
        title: 'Listing NFT',
        description: 'Transaction submitted. Waiting for confirmation...',
      });

      return hash;
    } catch (error: any) {
      DEBUG && console.error('Error listing NFT:', error);
      toast({
        title: 'Listing Failed',
        description: error.message || 'Failed to list NFT',
        variant: 'destructive',
      });
      throw error;
    }
  };

  /**
   * Buy an NFT from Open Marketplace
   * @param listId - The listing ID (from marketplace listings query)
   * @param amount - Number of units to buy (usually 1 for ERC721)
   * @param totalPrice - Total price in wei to pay
   */
  const buyItem = async (listId: bigint, amount: bigint, totalPrice: bigint) => {
    try {
      DEBUG && console.log('Buying from Open Marketplace:', {
        listId: listId.toString(),
        amount: amount.toString(),
        totalPrice: totalPrice.toString()
      });

      const hash = await writeContractAsync({
        address: OPEN_MARKET_CONFIG.address as `0x${string}`,
        abi: OPEN_MARKET_CONFIG.abi,
        functionName: 'buyItem',
        args: [listId, amount],
        value: totalPrice,
        account: address as `0x${string}`,
        chain: gravityChain,
      });

      setTxHash(hash);

      toast({
        title: 'Buying NFT',
        description: 'Transaction submitted. Waiting for confirmation...',
      });

      // Activity recording disabled - database tables not available
      DEBUG && console.log('✅ Open Market purchase completed');

      return hash;
    } catch (error: any) {
      DEBUG && console.error('Error buying NFT:', error);
      toast({
        title: 'Purchase Failed',
        description: error.message || 'Failed to buy NFT',
        variant: 'destructive',
      });
      throw error;
    }
  };

  /**
   * Make an offer on a listing
   * @param listId - The listing ID
   * @param payToken - Token address (0x0 for native G)
   * @param offerAmount - Total offer amount in wei
   * @param quantity - Number of units (usually 1 for ERC721)
   * @param durationDays - Number of days until offer expires (default: 7)
   */
  const makeOffer = async (listId: bigint, payToken: string, offerAmount: bigint, quantity: bigint, durationDays: number = 7) => {
    try {
      const duration = BigInt(durationDays * 24 * 60 * 60); // Convert days to seconds

      DEBUG && console.log('Making offer on Open Marketplace:', {
        listId: listId.toString(),
        payToken,
        offerAmount: offerAmount.toString(),
        quantity: quantity.toString(),
        duration: duration.toString()
      });

      const hash = await writeContractAsync({
        address: OPEN_MARKET_CONFIG.address as `0x${string}`,
        abi: OPEN_MARKET_CONFIG.abi,
        functionName: 'makeOffer',
        args: [listId, payToken as `0x${string}`, offerAmount, quantity, duration],
        value: payToken === '0x0000000000000000000000000000000000000000' ? offerAmount : BigInt(0),
        account: address as `0x${string}`,
        chain: gravityChain,
      });

      setTxHash(hash);

      // Activity recording disabled - database tables not available
      DEBUG && console.log('✅ Open Market offer made');

      toast({
        title: 'Making Offer',
        description: 'Transaction submitted. Waiting for confirmation...',
      });

      return hash;
    } catch (error: any) {
      DEBUG && console.error('Error making offer:', error);
      toast({
        title: 'Offer Failed',
        description: error.message || 'Failed to make offer',
        variant: 'destructive',
      });
      throw error;
    }
  };

  /**
   * Accept an offer on your listing
   * @param listId - The listing ID
   * @param offerId - Index of the offer to accept
   */
  const acceptOffer = async (listId: bigint, offerId: bigint) => {
    try {
      DEBUG && console.log('Accepting offer on Open Marketplace:', {
        listId: listId.toString(),
        offerId: offerId.toString()
      });

      const hash = await writeContractAsync({
        address: OPEN_MARKET_CONFIG.address as `0x${string}`,
        abi: OPEN_MARKET_CONFIG.abi,
        functionName: 'acceptOffer',
        args: [listId, offerId],
        account: address as `0x${string}`,
        chain: gravityChain,
      });

      setTxHash(hash);

      // Activity recording disabled - database tables not available
      DEBUG && console.log('✅ Open Market offer accepted');

      toast({
        title: 'Accepting Offer',
        description: 'Transaction submitted. Waiting for confirmation...',
      });

      return hash;
    } catch (error: any) {
      DEBUG && console.error('Error accepting offer:', error);
      toast({
        title: 'Accept Failed',
        description: error.message || 'Failed to accept offer',
        variant: 'destructive',
      });
      throw error;
    }
  };

  /**
   * Cancel your listing
   * @param listId - The listing ID
   */
  const cancelListing = async (listId: bigint) => {
    if (!address) {
      throw new Error('Wallet not connected');
    }

    let collectionAddress: string | null = null;
    let tokenId: bigint | null = null;

    try {
      DEBUG && console.log('Canceling listing on Open Marketplace:', {
        listId: listId.toString(),
        address: OPEN_MARKET_CONFIG.address,
        sender: address
      });

      // CRITICAL: Read listing data BEFORE cancellation (contract deletes it)
      try {
        const publicClient = getPublicClient(config, { chainId: gravityChain.id });
        if (!publicClient) throw new Error('Public client not available');

        const listing = await (publicClient.readContract as any)({
          address: OPEN_MARKET_CONFIG.address as `0x${string}`,
          abi: OPEN_MARKET_CONFIG.abi,
          functionName: 'listings',
          args: [listId],
        }) as any;

        // Listing struct returns: [seller, token, tokenId, payToken, pricePerUnit, amount, expiresAt, createdAt, isERC1155, isPrivate, allowedBuyer]
        // Index 0 = seller, Index 1 = token (collection address), Index 2 = tokenId
        const seller = listing[0];
        const token = listing[1];
        const listingTokenId = listing[2];
        
        if (seller && seller !== '0x0000000000000000000000000000000000000000') {
          collectionAddress = token;
          tokenId = listingTokenId;
          DEBUG && console.log('Read listing before cancel:', { collectionAddress, tokenId: tokenId?.toString() });
        } else {
          DEBUG && console.warn('Listing not found or already deleted');
        }
      } catch (readError) {
        DEBUG && console.warn('Could not read listing before cancel:', readError);
      }

      // Execute contract cancellation
      const hash = await writeContractAsync({
        address: OPEN_MARKET_CONFIG.address as `0x${string}`,
        abi: OPEN_MARKET_CONFIG.abi,
        functionName: 'cancelListing',
        args: [listId],
        account: address as `0x${string}`,
        chain: gravityChain,
      });

      setTxHash(hash);

      // Immediate database update (don't wait for event listener)
      try {
        // Dual update strategy: by collection+tokenId (primary) OR by list_id (fallback)
        let updateResult;
        
        if (collectionAddress && tokenId !== null) {
          // Primary: Update by collection_address + token_id (most reliable)
          updateResult = await supabase
            .from('external_marketplace_items')
            .update({ 
              is_active: false,
              updated_at: new Date().toISOString()
            })
            .eq('collection_address', collectionAddress.toLowerCase())
            .eq('token_id', tokenId.toString())
            .eq('is_active', true)
            .select();
          
          DEBUG && console.log('Database update by collection+tokenId:', updateResult);
        } else {
          // Fallback: Update by list_id only
          updateResult = await supabase
            .from('external_marketplace_items')
            .update({ 
              is_active: false,
              updated_at: new Date().toISOString()
            })
            .eq('list_id', Number(listId))
            .eq('is_active', true)
            .select();
          
          DEBUG && console.log('Database update by list_id:', updateResult);
        }

        if (updateResult.error) {
          DEBUG && console.error('Database update error:', updateResult.error);
        } else if (!updateResult.data?.length) {
          DEBUG && console.warn('Database update returned no rows - RLS may have blocked or listing not found');
        } else {
          DEBUG && console.log('Database updated successfully:', updateResult.data);
        }
      } catch (dbError) {
        DEBUG && console.error('Failed to update database:', dbError);
        // Don't throw - contract cancellation succeeded
      }

      // Invalidate React Query caches for instant UI updates
      queryClient.invalidateQueries({ queryKey: ['user-marketplace-listings'] });
      queryClient.invalidateQueries({ queryKey: ['external-marketplace-items'] });
      if (collectionAddress && tokenId !== null) {
        queryClient.invalidateQueries({ 
          queryKey: ['nft', collectionAddress.toLowerCase(), tokenId.toString()] 
        });
      }

      toast({
        title: 'Listing Canceled',
        description: 'Transaction submitted. Waiting for confirmation...',
      });

      return hash;
    } catch (error: any) {
      DEBUG && console.error('Error canceling listing:', error);
      DEBUG && console.error('Error details:', {
        message: error.message,
        code: error.code,
        data: error.data,
        shortMessage: error.shortMessage
      });
      
      // Check for common errors
      if (error.message?.includes('user rejected')) {
        toast({
          title: 'Transaction Rejected',
          description: 'You rejected the transaction in your wallet',
          variant: 'destructive',
        });
      } else if (error.message?.includes('execution reverted') || error.shortMessage?.includes('reverted')) {
        toast({
          title: 'Cannot Cancel Listing',
          description: 'This listing may have already been sold or canceled, or you may not be the owner.',
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Cancel Failed',
          description: error.shortMessage || error.message || 'Failed to cancel listing. Please refresh and try again.',
          variant: 'destructive',
        });
      }
      throw error;
    }
  };

  /**
   * Create an auction for an NFT
   * @param nftAddress - Collection contract address
   * @param tokenId - Token ID
   * @param minBidInWei - Minimum bid price in wei
   * @param durationHours - Auction duration in hours (default: 24)
   * @param reservePriceInWei - Optional reserve price in wei (0 for no reserve)
   */
  const createAuction = async (
    nftAddress: string,
    tokenId: bigint,
    minBidInWei: bigint,
    durationHours: number = 24,
    reservePriceInWei?: bigint
  ) => {
    try {
      const listingFee = parseEther('2'); // 2 G listing fee
      const duration = BigInt(durationHours * 60 * 60); // Convert hours to seconds
      const payToken = '0x0000000000000000000000000000000000000000'; // Native G token
      const amount = BigInt(1); // For ERC721, always 1

      DEBUG && console.log('Creating auction on Open Marketplace:', {
        nftAddress,
        tokenId: tokenId.toString(),
        payToken,
        minBid: minBidInWei.toString(),
        reservePrice: reservePriceInWei?.toString() || '0',
        duration: duration.toString(),
        amount: amount.toString(),
        listingFee: listingFee.toString(),
        durationHours
      });

      let hash: `0x${string}`;
      
      if (reservePriceInWei && reservePriceInWei > 0) {
        // Create auction with reserve price
        hash = await writeContractAsync({
          address: OPEN_MARKET_CONFIG.address as `0x${string}`,
          abi: OPEN_MARKET_CONFIG.abi,
          functionName: 'createAuctionWithReserve',
          args: [
            nftAddress as `0x${string}`,
            tokenId,
            payToken as `0x${string}`,
            minBidInWei,
            reservePriceInWei,
            duration,
            amount
          ],
          value: listingFee,
          account: address as `0x${string}`,
          chain: gravityChain,
        });
      } else {
        // Create standard auction
        hash = await writeContractAsync({
          address: OPEN_MARKET_CONFIG.address as `0x${string}`,
          abi: OPEN_MARKET_CONFIG.abi,
          functionName: 'createAuction',
          args: [
            nftAddress as `0x${string}`,
            tokenId,
            payToken as `0x${string}`,
            minBidInWei,
            duration,
            amount
          ],
          value: listingFee,
          account: address as `0x${string}`,
          chain: gravityChain,
        });
      }

      setTxHash(hash);

      // Record auction_start activity
      if (address) {
        const { supabase } = await import('@/integrations/supabase/client');
        
        // Get NFT metadata
        const { data: metadata } = await supabase
          .from('nft_metadata')
          .select('name, image_url')
          .eq('collection_address', nftAddress.toLowerCase())
          .eq('token_id', Number(tokenId))
          .maybeSingle();
        
        // Get user_id for notification
        const { data: userData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', address.toLowerCase())
          .single();
        
        await supabase.from('activities').insert({
          user_id: userData?.id,
          activity_type: 'auction_start',
          from_address: address.toLowerCase(),
          seller_address: address.toLowerCase(),
          collection_address: nftAddress.toLowerCase(),
          token_id: Number(tokenId),
          price: Number(minBidInWei) / 1e18,
          currency: 'G',
          transaction_hash: hash,
          nft_name: metadata?.name,
          nft_image_url: metadata?.image_url
        });
      }

      toast({
        title: 'Creating Auction',
        description: 'Transaction submitted. Waiting for confirmation...',
      });

      return hash;
    } catch (error: any) {
      DEBUG && console.error('Error creating auction:', error);
      toast({
        title: 'Auction Creation Failed',
        description: error.message || 'Failed to create auction',
        variant: 'destructive',
      });
      throw error;
    }
  };

  /**
   * Place a bid on an auction
   * @param auctionId - The auction ID
   * @param bidAmountInWei - Bid amount in wei (must be higher than current highest bid or minimum bid)
   */
  const placeBid = async (auctionId: bigint, bidAmountInWei: bigint) => {
    try {
      DEBUG && console.log('Placing bid on Open Marketplace auction:', {
        auctionId: auctionId.toString(),
        bidAmount: bidAmountInWei.toString()
      });

      const hash = await writeContractAsync({
        address: OPEN_MARKET_CONFIG.address as `0x${string}`,
        abi: OPEN_MARKET_CONFIG.abi,
        functionName: 'placeBid',
        args: [auctionId],
        value: bidAmountInWei,
        account: address as `0x${string}`,
        chain: gravityChain,
      });

      setTxHash(hash);

      // Activity recording disabled - database tables not available
      DEBUG && console.log('✅ Open Market bid placed');

      toast({
        title: 'Placing Bid',
        description: 'Transaction submitted. Waiting for confirmation...',
      });

      return hash;
    } catch (error: any) {
      DEBUG && console.error('Error placing bid:', error);
      toast({
        title: 'Bid Failed',
        description: error.message || 'Failed to place bid',
        variant: 'destructive',
      });
      throw error;
    }
  };

  /**
   * End an auction (can be called by anyone after auction ends)
   * @param auctionId - The auction ID
   */
  const endAuction = async (auctionId: bigint) => {
    try {
      DEBUG && console.log('Ending auction on Open Marketplace:', {
        auctionId: auctionId.toString()
      });

      const hash = await writeContractAsync({
        address: OPEN_MARKET_CONFIG.address as `0x${string}`,
        abi: OPEN_MARKET_CONFIG.abi,
        functionName: 'endAuction',
        args: [auctionId],
        account: address as `0x${string}`,
        chain: gravityChain,
      });

      setTxHash(hash);

      toast({
        title: 'Ending Auction',
        description: 'Transaction submitted. Waiting for confirmation...',
      });

      return hash;
    } catch (error: any) {
      DEBUG && console.error('Error ending auction:', error);
      toast({
        title: 'End Auction Failed',
        description: error.message || 'Failed to end auction',
        variant: 'destructive',
      });
      throw error;
    }
  };

  /**
   * Cancel your auction (only before any bids are placed)
   * @param auctionId - The auction ID
   */
  const cancelAuction = async (auctionId: bigint) => {
    try {
      DEBUG && console.log('Canceling auction on Open Marketplace:', {
        auctionId: auctionId.toString()
      });

      const hash = await writeContractAsync({
        address: OPEN_MARKET_CONFIG.address as `0x${string}`,
        abi: OPEN_MARKET_CONFIG.abi,
        functionName: 'cancelAuction',
        args: [auctionId],
        account: address as `0x${string}`,
        chain: gravityChain,
      });

      setTxHash(hash);

      toast({
        title: 'Canceling Auction',
        description: 'Transaction submitted. Waiting for confirmation...',
      });

      return hash;
    } catch (error: any) {
      DEBUG && console.error('Error canceling auction:', error);
      toast({
        title: 'Cancel Auction Failed',
        description: error.message || 'Failed to cancel auction',
        variant: 'destructive',
      });
      throw error;
    }
  };

  /**
   * Withdraw pending funds (from expired/cancelled offers, outbid auctions, etc.)
   * Expired offers automatically get added to pendingWithdrawals
   */
  const withdraw = async () => {
    try {
      DEBUG && console.log('Withdrawing pending funds from Open Marketplace');

      const hash = await writeContractAsync({
        address: OPEN_MARKET_CONFIG.address as `0x${string}`,
        abi: OPEN_MARKET_CONFIG.abi,
        functionName: 'withdraw',
        args: [],
        account: address as `0x${string}`,
        chain: gravityChain,
      });

      setTxHash(hash);

      toast({
        title: 'Withdrawing Funds',
        description: 'Transaction submitted. Waiting for confirmation...',
      });

      // Invalidate queries after withdrawal
      queryClient.invalidateQueries({ queryKey: ['pending-withdrawals'] });

      return hash;
    } catch (error: any) {
      DEBUG && console.error('Error withdrawing funds:', error);
      toast({
        title: 'Withdrawal Failed',
        description: error.message || 'Failed to withdraw funds',
        variant: 'destructive',
      });
      throw error;
    }
  };

  return {
    listItem,
    buyItem,
    makeOffer,
    acceptOffer,
    cancelListing,
    createAuction,
    placeBid,
    endAuction,
    cancelAuction,
    withdraw,
    isPending,
    isConfirming,
  };
}
