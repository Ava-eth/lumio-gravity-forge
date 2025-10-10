import { useState } from 'react';
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface ListNFTParams {
  nftId: string;
  tokenId: bigint;
  price: string;
  listingType: 'fixed_price' | 'auction';
  contractAddress: string;
  auctionDuration?: number; // hours
}

interface BuyNFTParams {
  marketplaceItemId: string;
  price: string;
  contractAddress: string;
  tokenId: bigint;
}

interface PlaceBidParams {
  marketplaceItemId: string;
  bidAmount: string;
}

// Basic marketplace ABI for ERC721 transfers
const MARKETPLACE_ABI = [
  {
    name: 'safeTransferFrom',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'from', type: 'address' },
      { name: 'to', type: 'address' },
      { name: 'tokenId', type: 'uint256' }
    ],
    outputs: []
  },
  {
    name: 'approve',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'tokenId', type: 'uint256' }
    ],
    outputs: []
  }
];

export const useLiveMarketplace = () => {
  const { address } = useAccount();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const listNFT = async (params: ListNFTParams) => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to list NFTs",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);

      // Calculate auction end time if auction
      const auctionEndTime = params.listingType === 'auction' 
        ? new Date(Date.now() + (params.auctionDuration || 24) * 60 * 60 * 1000).toISOString()
        : null;

      // Create marketplace listing in database
      const { data: listingData, error: listingError } = await supabase
        .from('marketplace_items')
        .insert({
          nft_id: params.nftId,
          seller_wallet_address: address,
          price: parseFloat(params.price),
          currency: 'G',
          listing_type: params.listingType,
          contract_address: params.contractAddress,
          token_id: Number(params.tokenId),
          auction_end_time: auctionEndTime,
          is_active: true
        })
        .select()
        .single();

      if (listingError) {
        throw new Error(`Failed to create listing: ${listingError.message}`);
      }

      toast({
        title: "NFT Listed Successfully",
        description: `Your NFT is now listed for ${params.price}G`,
      });

      return listingData;
    } catch (error: any) {
      console.error('List NFT error:', error);
      toast({
        title: "Listing failed",
        description: error.message || "Failed to list NFT",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const buyNFT = async (params: BuyNFTParams) => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to buy NFTs",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);

      // Get marketplace item details
      const { data: item, error: itemError } = await supabase
        .from('marketplace_items')
        .select('*, nfts(*)')
        .eq('id', params.marketplaceItemId)
        .single();

      if (itemError || !item) {
        throw new Error('Marketplace item not found');
      }

      // Convert price from G to wei (18 decimals)
      const priceInWei = BigInt(Math.floor(parseFloat(params.price) * 1e18));

      // Execute NFT transfer on blockchain
      writeContract({
        address: params.contractAddress as `0x${string}`,
        abi: MARKETPLACE_ABI,
        functionName: 'safeTransferFrom',
        args: [item.seller_wallet_address, address, params.tokenId],
        value: priceInWei,
      } as any);

      // Update marketplace item as sold
      const { error: updateError } = await supabase
        .from('marketplace_items')
        .update({ 
          is_active: false,
          transaction_hash: hash 
        })
        .eq('id', params.marketplaceItemId);

      if (updateError) {
        console.error('Error updating marketplace item:', updateError);
      }

      // Update NFT ownership
      const { error: nftError } = await supabase
        .from('nfts')
        .update({ 
          owner_id: address, // This should be mapped to user ID
          is_listed: false 
        })
        .eq('id', item.nft_id);

      if (nftError) {
        console.error('Error updating NFT ownership:', nftError);
      }

      toast({
        title: "NFT Purchased Successfully",
        description: `You bought the NFT for ${params.price}G`,
      });

    } catch (error: any) {
      console.error('Buy NFT error:', error);
      toast({
        title: "Purchase failed",
        description: error.message || "Failed to buy NFT",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const placeBid = async (params: PlaceBidParams) => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to place bids",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);

      // Record bid in database
      const { data: bidData, error: bidError } = await supabase
        .from('marketplace_bids')
        .insert({
          marketplace_item_id: params.marketplaceItemId,
          bidder_wallet_address: address,
          bid_amount: parseFloat(params.bidAmount),
          currency: 'G'
        })
        .select()
        .single();

      if (bidError) {
        throw new Error(`Failed to place bid: ${bidError.message}`);
      }

      // Update highest bid on marketplace item
      const { error: updateError } = await supabase
        .from('marketplace_items')
        .update({
          highest_bid: parseFloat(params.bidAmount),
          highest_bidder_wallet: address
        })
        .eq('id', params.marketplaceItemId);

      if (updateError) {
        console.error('Error updating highest bid:', updateError);
      }

      toast({
        title: "Bid Placed Successfully",
        description: `Your bid of ${params.bidAmount}G has been placed`,
      });

      return bidData;
    } catch (error: any) {
      console.error('Place bid error:', error);
      toast({
        title: "Bid failed",
        description: error.message || "Failed to place bid",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const endAuction = async (marketplaceItemId: string) => {
    if (!address) return;

    try {
      setLoading(true);

      // Get auction details
      const { data: auction, error } = await supabase
        .from('marketplace_items')
        .select('*, marketplace_bids(*)')
        .eq('id', marketplaceItemId)
        .single();

      if (error || !auction) {
        throw new Error('Auction not found');
      }

      // Find winning bid
      const winningBid = auction.marketplace_bids
        .sort((a: any, b: any) => b.bid_amount - a.bid_amount)[0];

      if (winningBid) {
        // Transfer NFT to winning bidder
        writeContract({
          address: auction.contract_address as `0x${string}`,
          abi: MARKETPLACE_ABI,
          functionName: 'safeTransferFrom',
          args: [auction.seller_wallet_address, winningBid.bidder_wallet_address, BigInt(auction.token_id)],
        } as any);

        // Update auction as ended
        await supabase
          .from('marketplace_items')
          .update({ 
            is_active: false,
            transaction_hash: hash 
          })
          .eq('id', marketplaceItemId);
      }

      toast({
        title: "Auction Ended",
        description: winningBid ? `NFT sold to highest bidder for ${winningBid.bid_amount}G` : "No bids received",
      });

    } catch (error: any) {
      console.error('End auction error:', error);
      toast({
        title: "Error ending auction",
        description: error.message || "Failed to end auction",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return {
    listNFT,
    buyNFT,
    placeBid,
    endAuction,
    loading: loading || isPending || isConfirming,
    isSuccess,
    hash
  };
};