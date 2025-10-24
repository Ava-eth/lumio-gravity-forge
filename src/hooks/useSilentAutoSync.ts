import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

/**
 * Silent auto-sync hook that refreshes data every second without showing loading states
 */
export function useSilentAutoSync(enabled: boolean = true) {
  const queryClient = useQueryClient();
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!enabled) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // Silently invalidate queries every second
    intervalRef.current = setInterval(() => {
      // Invalidate wallet NFTs
      queryClient.invalidateQueries({ 
        queryKey: ['wallet-nfts'],
        refetchType: 'none' // Don't trigger loading states
      });
      
      // Invalidate marketplace listings
      queryClient.invalidateQueries({ 
        queryKey: ['marketplace-listings'],
        refetchType: 'none'
      });
      
      // Invalidate user marketplace listings
      queryClient.invalidateQueries({ 
        queryKey: ['user-marketplace-listings'],
        refetchType: 'none'
      });

      // Refetch in background
      queryClient.refetchQueries({ 
        queryKey: ['wallet-nfts'],
        type: 'active'
      });
      
      queryClient.refetchQueries({ 
        queryKey: ['marketplace-listings'],
        type: 'active'
      });
      
      queryClient.refetchQueries({ 
        queryKey: ['user-marketplace-listings'],
        type: 'active'
      });
    }, 1000); // Every second

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [enabled, queryClient]);
}
