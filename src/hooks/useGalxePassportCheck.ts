import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useGalxePassportCheck(walletAddress: string | undefined) {
  return useQuery({
    queryKey: ['galxePassport', walletAddress],
    queryFn: async () => {
      if (!walletAddress) return { verified: false };

      const { data, error } = await supabase
        .from('users')
        .select('galxe_passport_verified')
        .eq('wallet_address', walletAddress)
        .single();

      if (error) {
        console.error('Error checking Galxe passport:', error);
        return { verified: false };
      }

      return { verified: data?.galxe_passport_verified || false };
    },
    enabled: !!walletAddress,
    staleTime: 5 * 60 * 1000 // Cache for 5 minutes
  });
}