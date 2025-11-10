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

  return {
    listItem,
    buyItem,
    makeOffer,
    acceptOffer,
    cancelListing,
    isPending,
    isConfirming,
  };
}
