import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { toast } from '@/hooks/use-toast';

export function useNFTLike(collectionAddress: string, tokenId: string, ownerAddress: string) {
  const { address } = useWallet();
  const [isLiked, setIsLiked] = useState(false);

  // Like mutation - only writes to DB
  const likeMutation = useMutation({
    mutationFn: async () => {
      if (!address) throw new Error('Please connect your wallet');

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

      // Ensure user exists in database
      const { data: existingUser } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', address.toLowerCase())
        .single();

      let userId;
      if (!existingUser) {
        // Create user if doesn't exist
        const { data: newUser, error: createError } = await supabase
          .from('users')
          .insert({ wallet_address: address.toLowerCase() })
          .select('id')
          .single();
        
        if (createError) throw createError;
        userId = newUser.id;
      } else {
        userId = existingUser.id;
      }

      // Check if already liked (prevent duplicates)
      const { data: existingLike } = await supabase
        .from('nft_likes')
        .select('id')
        .match({
          user_id: userId,
          collection_address: collectionAddress.toLowerCase(),
          token_id: parseInt(tokenId)
        })
        .maybeSingle();

      if (existingLike) {
        // Already liked, just update state
        return;
      }

      // Insert like
      const insertData: any = {
        user_id: userId,
        collection_address: collectionAddress.toLowerCase(),
        token_id: parseInt(tokenId),
        nft_id: null
      };

      const { error: likeError } = await supabase
        .from('nft_likes')
        .insert(insertData);

      if (likeError) throw likeError;
    },
    onSuccess: () => {
      setIsLiked(true);
      toast({ title: "NFT liked!" });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to like NFT",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Unlike mutation - only writes to DB  
  const unlikeMutation = useMutation({
    mutationFn: async () => {
      if (!address) throw new Error('Please connect your wallet');

      // Get user ID
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', address.toLowerCase())
        .single();

      if (!user) return; // If user doesn't exist, nothing to unlike

      // Delete using filter
      const deleteQuery: any = supabase
        .from('nft_likes')
        .delete()
        .match({
          user_id: user.id,
          collection_address: collectionAddress.toLowerCase(),
          token_id: parseInt(tokenId)
        });

      const result = await deleteQuery;
      if (result.error) throw result.error;
    },
    onSuccess: () => {
      setIsLiked(false);
      toast({ title: "NFT unliked!" });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to unlike NFT",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  return {
    isLiked,
    toggleLike: () => {
      if (isLiked) {
        unlikeMutation.mutate();
      } else {
        likeMutation.mutate();
      }
    },
    isLoading: likeMutation.isPending || unlikeMutation.isPending
  };
}
