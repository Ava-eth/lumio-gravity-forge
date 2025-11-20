import { supabase } from '@/integrations/supabase/client';

/**
 * Service to create notifications for different platform activities
 * This runs alongside activity recording to notify relevant users
 */

interface NotificationParams {
  userAddress: string;
  type: string;
  title: string;
  message: string;
  nftImageUrl?: string;
  nftName?: string;
  collectionAddress?: string;
  tokenId?: string;
  price?: string;
  currency?: string;
  fromAddress?: string;
  toAddress?: string;
  transactionHash?: string;
}

export class NotificationService {
  /**
   * Create a notification for a user
   */
  static async create(params: NotificationParams): Promise<void> {
    try {
      // Get user ID from wallet address
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .ilike('wallet_address', params.userAddress)
        .single();

      if (!user) {
        // Create user if doesn't exist
        const { data: newUser } = await supabase
          .from('users')
          .insert({ wallet_address: params.userAddress.toLowerCase() })
          .select('id')
          .single();

        if (!newUser) {
          console.error('Failed to create user for notification');
          return;
        }
        user.id = newUser.id;
      }

      const { error } = await supabase
        .from('notifications')
        .insert({
          user_id: user.id,
          type: params.type,
          title: params.title,
          message: params.message,
          nft_image_url: params.nftImageUrl,
          nft_name: params.nftName,
          collection_address: params.collectionAddress,
          token_id: params.tokenId,
          price: params.price,
          currency: params.currency || 'G',
          from_address: params.fromAddress,
          to_address: params.toAddress,
          transaction_hash: params.transactionHash,
        });

      if (error) {
        console.error('Failed to create notification:', error);
      }
    } catch (error) {
      console.error('Notification creation error:', error);
    }
  }

  /**
   * Notify seller when their NFT receives a like
   */
  static async notifyLike(params: {
    sellerAddress: string;
    likerAddress: string;
    nftName?: string;
    nftImageUrl?: string;
    collectionAddress: string;
    tokenId: number;
  }) {
    await this.create({
      userAddress: params.sellerAddress,
      type: 'like',
      title: '❤️ New Like',
      message: `${params.likerAddress.slice(0, 6)}...${params.likerAddress.slice(-4)} liked ${params.nftName || 'your NFT'}`,
      nftImageUrl: params.nftImageUrl,
      nftName: params.nftName,
      collectionAddress: params.collectionAddress,
      tokenId: params.tokenId.toString(),
      fromAddress: params.likerAddress,
    });
  }

  /**
   * Notify creator when they get a new follower
   */
  static async notifyFollow(params: {
    creatorAddress: string;
    followerAddress: string;
    followerName?: string;
  }) {
    const displayName = params.followerName || `${params.followerAddress.slice(0, 6)}...${params.followerAddress.slice(-4)}`;
    
    await this.create({
      userAddress: params.creatorAddress,
      type: 'follow',
      title: '👤 New Follower',
      message: `${displayName} started following you`,
      fromAddress: params.followerAddress,
    });
  }

  /**
   * Notify seller when their NFT is purchased
   */
  static async notifySale(params: {
    sellerAddress: string;
    buyerAddress: string;
    nftName?: string;
    nftImageUrl?: string;
    collectionAddress: string;
    tokenId: number;
    price: string;
    currency?: string;
    transactionHash?: string;
  }) {
    await this.create({
      userAddress: params.sellerAddress,
      type: 'sell',
      title: '💰 NFT Sold!',
      message: `${params.nftName || 'Your NFT'} sold for ${params.price} ${params.currency || 'G'}`,
      nftImageUrl: params.nftImageUrl,
      nftName: params.nftName,
      collectionAddress: params.collectionAddress,
      tokenId: params.tokenId.toString(),
      price: params.price,
      currency: params.currency,
      toAddress: params.buyerAddress,
      fromAddress: params.sellerAddress,
      transactionHash: params.transactionHash,
    });
  }

  /**
   * Notify buyer when they successfully purchase an NFT
   */
  static async notifyPurchase(params: {
    buyerAddress: string;
    sellerAddress: string;
    nftName?: string;
    nftImageUrl?: string;
    collectionAddress: string;
    tokenId: number;
    price: string;
    currency?: string;
    transactionHash?: string;
  }) {
    await this.create({
      userAddress: params.buyerAddress,
      type: 'buy',
      title: '🎉 Purchase Successful',
      message: `You bought ${params.nftName || 'an NFT'} for ${params.price} ${params.currency || 'G'}`,
      nftImageUrl: params.nftImageUrl,
      nftName: params.nftName,
      collectionAddress: params.collectionAddress,
      tokenId: params.tokenId.toString(),
      price: params.price,
      currency: params.currency,
      fromAddress: params.sellerAddress,
      toAddress: params.buyerAddress,
      transactionHash: params.transactionHash,
    });
  }

  /**
   * Notify seller when NFT receives a bid
   */
  static async notifyBid(params: {
    sellerAddress: string;
    bidderAddress: string;
    nftName?: string;
    nftImageUrl?: string;
    collectionAddress: string;
    tokenId: number;
    bidAmount: string;
    currency?: string;
    transactionHash?: string;
  }) {
    await this.create({
      userAddress: params.sellerAddress,
      type: 'bid',
      title: '🔨 New Bid',
      message: `${params.bidderAddress.slice(0, 6)}...${params.bidderAddress.slice(-4)} bid ${params.bidAmount} ${params.currency || 'G'} on ${params.nftName || 'your NFT'}`,
      nftImageUrl: params.nftImageUrl,
      nftName: params.nftName,
      collectionAddress: params.collectionAddress,
      tokenId: params.tokenId.toString(),
      price: params.bidAmount,
      currency: params.currency,
      fromAddress: params.bidderAddress,
      transactionHash: params.transactionHash,
    });
  }

  /**
   * Notify previous highest bidder when they're outbid
   */
  static async notifyOutbid(params: {
    previousBidderAddress: string;
    newBidderAddress: string;
    nftName?: string;
    nftImageUrl?: string;
    collectionAddress: string;
    tokenId: number;
    newBidAmount: string;
    currency?: string;
  }) {
    await this.create({
      userAddress: params.previousBidderAddress,
      type: 'auction_outbid',
      title: '⚠️ Outbid',
      message: `You've been outbid on ${params.nftName || 'an NFT'}. New bid: ${params.newBidAmount} ${params.currency || 'G'}`,
      nftImageUrl: params.nftImageUrl,
      nftName: params.nftName,
      collectionAddress: params.collectionAddress,
      tokenId: params.tokenId.toString(),
      price: params.newBidAmount,
      currency: params.currency,
      fromAddress: params.newBidderAddress,
    });
  }

  /**
   * Notify winner when auction ends
   */
  static async notifyAuctionWon(params: {
    winnerAddress: string;
    nftName?: string;
    nftImageUrl?: string;
    collectionAddress: string;
    tokenId: number;
    winningBid: string;
    currency?: string;
  }) {
    await this.create({
      userAddress: params.winnerAddress,
      type: 'auction_won',
      title: '🏆 Auction Won!',
      message: `Congratulations! You won ${params.nftName || 'the auction'} for ${params.winningBid} ${params.currency || 'G'}`,
      nftImageUrl: params.nftImageUrl,
      nftName: params.nftName,
      collectionAddress: params.collectionAddress,
      tokenId: params.tokenId.toString(),
      price: params.winningBid,
      currency: params.currency,
    });
  }

  /**
   * Notify seller when NFT is listed
   */
  static async notifyListed(params: {
    sellerAddress: string;
    nftName?: string;
    nftImageUrl?: string;
    collectionAddress: string;
    tokenId: number;
    price: string;
    currency?: string;
  }) {
    await this.create({
      userAddress: params.sellerAddress,
      type: 'list',
      title: '📝 NFT Listed',
      message: `${params.nftName || 'Your NFT'} is now listed for ${params.price} ${params.currency || 'G'}`,
      nftImageUrl: params.nftImageUrl,
      nftName: params.nftName,
      collectionAddress: params.collectionAddress,
      tokenId: params.tokenId.toString(),
      price: params.price,
      currency: params.currency,
    });
  }

  /**
   * Notify seller when NFT is delisted
   */
  static async notifyDelisted(params: {
    sellerAddress: string;
    nftName?: string;
    nftImageUrl?: string;
    collectionAddress: string;
    tokenId: number;
  }) {
    await this.create({
      userAddress: params.sellerAddress,
      type: 'delist',
      title: '❌ NFT Delisted',
      message: `${params.nftName || 'Your NFT'} has been removed from the marketplace`,
      nftImageUrl: params.nftImageUrl,
      nftName: params.nftName,
      collectionAddress: params.collectionAddress,
      tokenId: params.tokenId.toString(),
    });
  }
}

export default NotificationService;
