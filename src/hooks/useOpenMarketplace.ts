import { useWriteContract, useWaitForTransactionReceipt, useAccount } from 'wagmi';
import { useState } from 'react';
import { parseEther } from 'viem';
import { useToast } from '@/hooks/use-toast';
import { OPEN_MARKET_CONFIG } from '@/config/contracts';
import { gravityChain } from '@/config/wagmi';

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

      console.log('Listing on Open Marketplace:', {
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
      console.error('Error listing NFT:', error);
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
      console.log('Buying from Open Marketplace:', {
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

      // Record purchase and sale activities
      if (address) {
        try {
          const { supabase } = await import('@/integrations/supabase/client');
          
          // Get listing details to find seller and NFT info
          const { data: listingData } = await supabase
            .from('open_market_listings')
            .select('seller, token, token_id, name, image')
            .eq('list_id', Number(listId))
            .single();

          if (listingData) {
            const priceInG = Number(totalPrice) / 1e18;
            const sellerAddress = listingData.seller;
            
            // Get buyer's user_id
            const { data: buyerUserData } = await supabase
              .from('users')
              .select('id')
              .eq('wallet_address', address.toLowerCase())
              .single();
            
            // Get seller's user_id
            const { data: sellerUserData } = await supabase
              .from('users')
              .select('id')
              .eq('wallet_address', sellerAddress.toLowerCase())
              .single();
            
            // Record purchase activity for buyer
            await supabase.from('activities').insert({
              user_id: buyerUserData?.id,
              activity_type: 'purchase',
              from_address: sellerAddress.toLowerCase(),
              to_address: address.toLowerCase(),
              buyer_address: address.toLowerCase(),
              seller_address: sellerAddress.toLowerCase(),
              collection_address: listingData.token.toLowerCase(),
              token_id: Number(listingData.token_id),
              price: priceInG,
              currency: 'G',
              transaction_hash: hash,
              nft_name: listingData.name,
              nft_image_url: listingData.image
            });
            
            // Record sale activity for seller
            await supabase.from('activities').insert({
              user_id: sellerUserData?.id,
              activity_type: 'sale',
              from_address: sellerAddress.toLowerCase(),
              to_address: address.toLowerCase(),
              buyer_address: address.toLowerCase(),
              seller_address: sellerAddress.toLowerCase(),
              collection_address: listingData.token.toLowerCase(),
              token_id: Number(listingData.token_id),
              price: priceInG,
              currency: 'G',
              transaction_hash: hash,
              nft_name: listingData.name,
              nft_image_url: listingData.image
            });
            
            console.log('✅ Open Market purchase/sale activities recorded');
          }
        } catch (activityError) {
          console.error('Failed to record Open Market activities:', activityError);
        }
      }

      return hash;
    } catch (error: any) {
      console.error('Error buying NFT:', error);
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

      console.log('Making offer on Open Marketplace:', {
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

      // Record offer activities
      if (address) {
        const { supabase } = await import('@/integrations/supabase/client');
        const offerInG = Number(offerAmount) / 1e18;
        
        // Get listing details
        const { data: listingData } = await supabase
          .from('open_market_listings')
          .select('token, token_id, seller, name, image')
          .eq('list_id', Number(listId))
          .single();
        
        // Get offerer's user_id
        const { data: offererData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', address.toLowerCase())
          .single();
        
        // Record for offerer's history
        await supabase.from('activities').insert({
          user_id: offererData?.id,
          activity_type: 'offer_received',
          from_address: address.toLowerCase(),
          collection_address: listingData?.token.toLowerCase(),
          token_id: Number(listingData?.token_id),
          price: offerInG,
          currency: 'G',
          transaction_hash: hash,
          nft_name: listingData?.name,
          nft_image_url: listingData?.image
        });
        
        // Notify listing owner about the offer
        if (listingData?.seller && listingData.seller !== address.toLowerCase()) {
          const { data: ownerData } = await supabase
            .from('users')
            .select('id')
            .eq('wallet_address', listingData.seller.toLowerCase())
            .single();
          
          await supabase.from('activities').insert({
            user_id: ownerData?.id,
            activity_type: 'offer_received',
            from_address: address.toLowerCase(),
            to_address: listingData.seller.toLowerCase(),
            collection_address: listingData.token.toLowerCase(),
            token_id: Number(listingData.token_id),
            price: offerInG,
            currency: 'G',
            transaction_hash: hash,
            nft_name: listingData.name,
            nft_image_url: listingData.image
          });
        }
      }

      toast({
        title: 'Making Offer',
        description: 'Transaction submitted. Waiting for confirmation...',
      });

      return hash;
    } catch (error: any) {
      console.error('Error making offer:', error);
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
      console.log('Accepting offer on Open Marketplace:', {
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

      // Record offer_accepted activity
      if (address) {
        const { supabase } = await import('@/integrations/supabase/client');
        
        // Get listing details
        const { data: listingData } = await supabase
          .from('open_market_listings')
          .select('token, token_id, name, image')
          .eq('list_id', Number(listId))
          .single();
        
        // Get seller's user_id
        const { data: sellerData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', address.toLowerCase())
          .single();
        
        await supabase.from('activities').insert({
          user_id: sellerData?.id,
          activity_type: 'offer_accepted',
          from_address: address.toLowerCase(),
          collection_address: listingData?.token.toLowerCase(),
          token_id: Number(listingData?.token_id),
          transaction_hash: hash,
          nft_name: listingData?.name,
          nft_image_url: listingData?.image
        });
      }

      toast({
        title: 'Accepting Offer',
        description: 'Transaction submitted. Waiting for confirmation...',
      });

      return hash;
    } catch (error: any) {
      console.error('Error accepting offer:', error);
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
    try {
      console.log('Canceling listing on Open Marketplace:', {
        listId: listId.toString()
      });

      const hash = await writeContractAsync({
        address: OPEN_MARKET_CONFIG.address as `0x${string}`,
        abi: OPEN_MARKET_CONFIG.abi,
        functionName: 'cancelListing',
        args: [listId],
        account: address as `0x${string}`,
        chain: gravityChain,
      });

      setTxHash(hash);

      toast({
        title: 'Canceling Listing',
        description: 'Transaction submitted. Waiting for confirmation...',
      });

      return hash;
    } catch (error: any) {
      console.error('Error canceling listing:', error);
      toast({
        title: 'Cancel Failed',
        description: error.message || 'Failed to cancel listing',
        variant: 'destructive',
      });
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

      console.log('Creating auction on Open Marketplace:', {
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
      console.error('Error creating auction:', error);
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
      console.log('Placing bid on Open Marketplace auction:', {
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

      // Record bid activity and notify auction owner
      if (address) {
        const { supabase } = await import('@/integrations/supabase/client');
        const bidInG = Number(bidAmountInWei) / 1e18;
        
        // Get auction details to find owner
        const { data: auctionData } = await supabase
          .from('open_market_auctions')
          .select('token, token_id, seller, name, image')
          .eq('auction_id', Number(auctionId))
          .single();
        
        // Get bidder's user_id
        const { data: bidderData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', address.toLowerCase())
          .single();
        
        // Record bid for bidder's history
        await supabase.from('activities').insert({
          user_id: bidderData?.id,
          activity_type: 'bid',
          from_address: address.toLowerCase(),
          buyer_address: address.toLowerCase(),
          collection_address: auctionData?.token.toLowerCase(),
          token_id: Number(auctionData?.token_id),
          price: bidInG,
          currency: 'G',
          transaction_hash: hash,
          nft_name: auctionData?.name,
          nft_image_url: auctionData?.image
        });
        
        // Notify auction owner about the bid
        if (auctionData?.seller && auctionData.seller !== address.toLowerCase()) {
          const { data: ownerData } = await supabase
            .from('users')
            .select('id')
            .eq('wallet_address', auctionData.seller.toLowerCase())
            .single();
          
          await supabase.from('activities').insert({
            user_id: ownerData?.id,
            activity_type: 'bid',
            from_address: address.toLowerCase(),
            to_address: auctionData.seller.toLowerCase(),
            seller_address: auctionData.seller.toLowerCase(),
            buyer_address: address.toLowerCase(),
            collection_address: auctionData.token.toLowerCase(),
            token_id: Number(auctionData.token_id),
            price: bidInG,
            currency: 'G',
            transaction_hash: hash,
            nft_name: auctionData.name,
            nft_image_url: auctionData.image
          });
        }
      }

      toast({
        title: 'Placing Bid',
        description: 'Transaction submitted. Waiting for confirmation...',
      });

      return hash;
    } catch (error: any) {
      console.error('Error placing bid:', error);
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
      console.log('Ending auction on Open Marketplace:', {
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
      console.error('Error ending auction:', error);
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
      console.log('Canceling auction on Open Marketplace:', {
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
      console.error('Error canceling auction:', error);
      toast({
        title: 'Cancel Auction Failed',
        description: error.message || 'Failed to cancel auction',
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
    isPending,
    isConfirming,
  };
}
