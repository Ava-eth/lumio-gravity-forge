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

    // Invalidate and refetch queries every 3 seconds
    const refreshData = () => {
      // Invalidate and refetch wallet NFTs
      queryClient.invalidateQueries({ 
        queryKey: ['wallet-nfts']
      });
      queryClient.refetchQueries({ 
        queryKey: ['wallet-nfts']
      });
      
      // Invalidate and refetch marketplace listings
      queryClient.invalidateQueries({ 
        queryKey: ['marketplace-listings']
      });
      queryClient.refetchQueries({ 
        queryKey: ['marketplace-listings']
      });
      
      // Invalidate and refetch user marketplace listings
      queryClient.invalidateQueries({ 
        queryKey: ['user-marketplace-listings']
      });
      queryClient.refetchQueries({ 
        queryKey: ['user-marketplace-listings']
      });
    };

    // Initial refresh on mount
    refreshData();

    // Set up interval
    intervalRef.current = setInterval(refreshData, 3000); // Every 3 seconds

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [enabled, queryClient]);
}
