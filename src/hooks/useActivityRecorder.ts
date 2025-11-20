import { useActivity } from './useActivity';
import { useWallet } from './useWallet';
import { supabase } from '@/integrations/supabase/client';

/**
 * Hook to automatically record user activities across the platform
 * Call these functions after successful transactions to log activity
 */
export function useActivityRecorder() {
  const { recordActivity } = useActivity();
  const { address } = useWallet();

  // Helper to get or create user and return user_id
  const getUserId = async (): Promise<string | null> => {
    if (!address) return null;

    // Try to get existing user
    const { data: existingUser } = await supabase
      .from('users')
      .select('id')
      .ilike('wallet_address', address)
      .single();

    if (existingUser) return existingUser.id;

    // If not found, create user
    const { data: newUser } = await supabase
      .from('users')
      .insert({ wallet_address: address.toLowerCase() })
      .select('id')
      .single();

    return newUser?.id || null;
  };

  const recordMint = async (params: {
    nft_name?: string;
    nft_image_url?: string;
    collection_address: string;
    token_id: string;
    transaction_hash?: string;
  }) => {
    if (!address) return;
    const user_id = await getUserId();
    if (!user_id) return;
    
    recordActivity({
      user_id,
      activity_type: 'mint',
      from_address: address,
      nft_name: params.nft_name,
      nft_image_url: params.nft_image_url,
      collection_address: params.collection_address,
      token_id: params.token_id,
      transaction_hash: params.transaction_hash,
      currency: 'G'
    });
  };

  const recordList = async (params: {
    nft_name?: string;
    nft_image_url?: string;
    collection_address: string;
    token_id: string;
    price: number;
    transaction_hash?: string;
  }) => {
    if (!address) return;
    const user_id = await getUserId();
    if (!user_id) return;
    
    recordActivity({
      user_id,
      activity_type: 'list',
      from_address: address,
      nft_name: params.nft_name,
      nft_image_url: params.nft_image_url,
      collection_address: params.collection_address,
      token_id: params.token_id,
      price: params.price,
      seller_address: address,
      transaction_hash: params.transaction_hash,
      currency: 'G'
    });
  };

  const recordDelist = async (params: {
    nft_name?: string;
    nft_image_url?: string;
    collection_address: string;
    token_id: string;
    transaction_hash?: string;
  }) => {
    if (!address) return;
    const user_id = await getUserId();
    if (!user_id) return;
    
    recordActivity({
      user_id,
      activity_type: 'delist',
      from_address: address,
      nft_name: params.nft_name,
      nft_image_url: params.nft_image_url,
      collection_address: params.collection_address,
      token_id: params.token_id,
      transaction_hash: params.transaction_hash
    });
  };

  const recordPurchase = async (params: {
    nft_name?: string;
    nft_image_url?: string;
    collection_address: string;
    token_id: string;
    price: number;
    seller_address: string;
    transaction_hash?: string;
  }) => {
    if (!address) return;
    const user_id = await getUserId();
    if (!user_id) return;
    
    recordActivity({
      user_id,
      activity_type: 'purchase',
      from_address: params.seller_address,
      to_address: address,
      nft_name: params.nft_name,
      nft_image_url: params.nft_image_url,
      collection_address: params.collection_address,
      token_id: params.token_id,
      price: params.price,
      buyer_address: address,
      seller_address: params.seller_address,
      transaction_hash: params.transaction_hash,
      currency: 'G'
    });
  };

  const recordSale = async (params: {
    nft_name?: string;
    nft_image_url?: string;
    collection_address: string;
    token_id: string;
    price: number;
    buyer_address: string;
    seller_address?: string; // Optional: if not provided, use current wallet
    transaction_hash?: string;
  }) => {
    // Use provided seller_address or fallback to current wallet
    const sellerAddr = params.seller_address || address;
    if (!sellerAddr) return;
    const user_id = await getUserId();
    if (!user_id) return;
    
    recordActivity({
      user_id,
      activity_type: 'sale',
      from_address: sellerAddr,
      to_address: params.buyer_address,
      nft_name: params.nft_name,
      nft_image_url: params.nft_image_url,
      collection_address: params.collection_address,
      token_id: params.token_id,
      price: params.price,
      buyer_address: params.buyer_address,
      seller_address: sellerAddr, // Use explicit seller address
      transaction_hash: params.transaction_hash,
      currency: 'G'
    });
  };

  const recordTransfer = async (params: {
    nft_name?: string;
    nft_image_url?: string;
    collection_address: string;
    token_id: string;
    to_address: string;
    transaction_hash?: string;
  }) => {
    if (!address) return;
    const user_id = await getUserId();
    if (!user_id) return;
    
    recordActivity({
      user_id,
      activity_type: 'transfer',
      from_address: address,
      to_address: params.to_address,
      nft_name: params.nft_name,
      nft_image_url: params.nft_image_url,
      collection_address: params.collection_address,
      token_id: params.token_id,
      transaction_hash: params.transaction_hash
    });
  };

  const recordDeploy = async (params: {
    collection_address: string;
    transaction_hash?: string;
    deployment_type?: 'nft' | 'token';
    contract_name?: string;
  }) => {
    if (!address) return;
    const user_id = await getUserId();
    if (!user_id) return;
    
    recordActivity({
      user_id,
      activity_type: 'deploy',
      from_address: address,
      collection_address: params.collection_address,
      transaction_hash: params.transaction_hash,
      nft_name: params.contract_name,
      currency: 'G'
    });
  };

  const recordStake = async (params: {
    collection_address: string;
    token_id: string;
    transaction_hash?: string;
  }) => {
    if (!address) return;
    const user_id = await getUserId();
    if (!user_id) return;
    
    recordActivity({
      user_id,
      activity_type: 'stake' as any, // Type will be updated after DB regeneration
      from_address: address,
      collection_address: params.collection_address,
      token_id: params.token_id,
      transaction_hash: params.transaction_hash,
      currency: 'G'
    });
  };

  const recordUnstake = async (params: {
    collection_address: string;
    token_id: string;
    transaction_hash?: string;
  }) => {
    if (!address) return;
    const user_id = await getUserId();
    if (!user_id) return;
    
    recordActivity({
      user_id,
      activity_type: 'unstake' as any, // Type will be updated after DB regeneration
      from_address: address,
      collection_address: params.collection_address,
      token_id: params.token_id,
      transaction_hash: params.transaction_hash
    });
  };

  // Auction-related activities
  const recordBid = async (params: {
    nft_name?: string;
    nft_image_url?: string;
    collection_address: string;
    token_id: string;
    price: number;
    seller_address?: string; // Auction owner
    transaction_hash?: string;
  }) => {
    if (!address) return;
    
    // Record for bidder
    const user_id = await getUserId();
    if (user_id) {
      recordActivity({
        user_id,
        activity_type: 'bid',
        from_address: address,
        nft_name: params.nft_name,
        nft_image_url: params.nft_image_url,
        collection_address: params.collection_address,
        token_id: params.token_id,
        price: params.price,
        transaction_hash: params.transaction_hash,
        currency: 'G'
      });
    }

    // Notify auction owner if provided
    if (params.seller_address && params.seller_address.toLowerCase() !== address.toLowerCase()) {
      const { data: sellerUser } = await supabase
        .from('users')
        .select('id')
        .ilike('wallet_address', params.seller_address)
        .single();
      
      if (sellerUser) {
        recordActivity({
          user_id: sellerUser.id,
          activity_type: 'bid',
          from_address: address,
          to_address: params.seller_address,
          nft_name: params.nft_name,
          nft_image_url: params.nft_image_url,
          collection_address: params.collection_address,
          token_id: params.token_id,
          price: params.price,
          transaction_hash: params.transaction_hash,
          currency: 'G'
        });
      }
    }
  };

  const recordAuctionWon = async (params: {
    nft_name?: string;
    nft_image_url?: string;
    collection_address: string;
    token_id: string;
    price: number;
    transaction_hash?: string;
  }) => {
    if (!address) return;
    const user_id = await getUserId();
    if (!user_id) return;
    
    recordActivity({
      user_id,
      activity_type: 'auction_won',
      to_address: address,
      nft_name: params.nft_name,
      nft_image_url: params.nft_image_url,
      collection_address: params.collection_address,
      token_id: params.token_id,
      price: params.price,
      transaction_hash: params.transaction_hash,
      currency: 'G'
    });
  };

  const recordOutbid = async (params: {
    nft_name?: string;
    nft_image_url?: string;
    collection_address: string;
    token_id: string;
    previous_bid: number;
    new_bid: number;
    outbid_user_address: string; // The person who got outbid
  }) => {
    // Notify the user who got outbid
    const { data: outbidUser } = await supabase
      .from('users')
      .select('id')
      .ilike('wallet_address', params.outbid_user_address)
      .single();
    
    if (outbidUser) {
      recordActivity({
        user_id: outbidUser.id,
        activity_type: 'auction_outbid',
        nft_name: params.nft_name,
        nft_image_url: params.nft_image_url,
        collection_address: params.collection_address,
        token_id: params.token_id,
        price: params.new_bid,
        currency: 'G'
      });
    }
  };

  return {
    recordMint,
    recordList,
    recordDelist,
    recordPurchase,
    recordSale,
    recordTransfer,
    recordDeploy,
    recordStake,
    recordUnstake,
    recordBid,
    recordAuctionWon,
    recordOutbid,
  };
}
