import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';

export function useNFTView(collectionAddress: string, tokenId: string, ownerAddress: string) {
  const { address } = useWallet();

  useEffect(() => {
    // Record view on mount - only writes to DB
    const recordView = async () => {
      try {
        // Ensure owner exists in users table
        if (ownerAddress) {
          const { data: ownerUser } = await supabase
            .from('users')
            .select('id')
            .eq('wallet_address', ownerAddress.toLowerCase())
            .single();
          
          if (!ownerUser) {
            await supabase
              .from('users')
              .insert({ wallet_address: ownerAddress.toLowerCase() });
          }
        }

        // Get user ID if wallet is connected
        let userId = null;
        if (address) {
          const { data: existingUser } = await supabase
            .from('users')
            .select('id')
            .eq('wallet_address', address.toLowerCase())
            .single();
          
          if (!existingUser) {
            // Create user if doesn't exist
            const { data: newUser } = await supabase
              .from('users')
              .insert({ wallet_address: address.toLowerCase() })
              .select('id')
              .single();
            
            if (newUser) userId = newUser.id;
          } else {
            userId = existingUser.id;
          }
        }

        // Insert view
        await supabase
          .from('nft_views')
          .insert({
            user_id: userId,
            collection_address: collectionAddress.toLowerCase(),
            token_id: parseInt(tokenId),
            nft_id: null
          } as any);
      } catch (error) {
        console.error('Error recording NFT view:', error);
      }
    };

    if (collectionAddress && tokenId && ownerAddress) {
      recordView();
    }
  }, [collectionAddress, tokenId, ownerAddress, address]);
}
