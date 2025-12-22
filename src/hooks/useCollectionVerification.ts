import { useState, useEffect } from 'react';
import { useReadContract, useWriteContract, useAccount } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { OPEN_MARKET_CONFIG } from '@/config/contracts';
import { useToast } from '@/hooks/use-toast';
import { gravityChain } from '@/config/wagmi';

const DEBUG = import.meta.env.DEV && false;

/**
 * Hook to manage collection verification for Open Marketplace
 * - Checks on-chain verification status
 * - Submits verification requests to database
 * - Admin function to verify collections on-chain
 */
export function useCollectionVerification(collectionAddress: string) {
  const { toast } = useToast();
  const { address } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const [verificationRequest, setVerificationRequest] = useState<any>(null);
  const [isLoadingRequest, setIsLoadingRequest] = useState(false);

  // Check on-chain verification status
  const { data: isVerifiedOnChain, isLoading: isCheckingVerification, refetch: refetchVerification } = useReadContract({
    address: OPEN_MARKET_CONFIG.address as `0x${string}`,
    abi: OPEN_MARKET_CONFIG.abi,
    functionName: 'verifiedCollections',
    args: [collectionAddress as `0x${string}`],
    chainId: gravityChain.id,
  });

  // Fetch verification request from database
  useEffect(() => {
    if (!collectionAddress) return;

    const fetchVerificationRequest = async () => {
      setIsLoadingRequest(true);
      try {
        const { data, error } = await supabase
          .from('collection_verification_requests')
          .select('*')
          .eq('contract_address', collectionAddress.toLowerCase())
          .order('requested_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (error && error.code !== 'PGRST116') { // Ignore "not found" error
          console.error('Error fetching verification request:', error);
        } else {
          setVerificationRequest(data);
        }
      } catch (error) {
        console.error('Error fetching verification request:', error);
      } finally {
        setIsLoadingRequest(false);
      }
    };

    fetchVerificationRequest();

    // Subscribe to changes
    const subscription = supabase
      .channel(`verification_${collectionAddress}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'collection_verification_requests',
          filter: `contract_address=eq.${collectionAddress.toLowerCase()}`,
        },
        (payload) => {
          DEBUG && console.log('Verification request updated:', payload);
          if (payload.eventType === 'DELETE') {
            setVerificationRequest(null);
          } else {
            setVerificationRequest(payload.new);
          }
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [collectionAddress]);

  /**
   * Submit a verification request to database
   * @param collectionName - Name of the collection
   * @param collectionSymbol - Symbol of the collection
   * @param totalSupply - Total supply of NFTs
   */
  const requestVerification = async (
    collectionName: string,
    collectionSymbol: string = '',
    totalSupply: number = 0
  ) => {
    if (!address) {
      toast({
        title: 'Connect Wallet',
        description: 'Please connect your wallet to request verification',
        variant: 'destructive',
      });
      return;
    }

    if (!collectionAddress) {
      toast({
        title: 'Invalid Collection',
        description: 'Collection address is required',
        variant: 'destructive',
      });
      return;
    }

    try {
      // Check if request already exists
      const { data: existing } = await supabase
        .from('collection_verification_requests')
        .select('*')
        .eq('contract_address', collectionAddress.toLowerCase())
        .eq('status', 'pending')
        .maybeSingle();

      if (existing) {
        toast({
          title: 'Request Already Exists',
          description: 'A verification request for this collection is already pending',
        });
        return;
      }

      const { data, error } = await supabase
        .from('collection_verification_requests')
        .insert({
          contract_address: collectionAddress.toLowerCase(),
          contract_name: collectionName,
          contract_symbol: collectionSymbol,
          owner_wallet: address.toLowerCase(),
          total_supply: totalSupply,
          status: 'pending',
        })
        .select()
        .single();

      if (error) throw error;

      setVerificationRequest(data);

      toast({
        title: 'Verification Requested',
        description: 'Your collection verification request has been submitted',
      });

      return data;
    } catch (error: any) {
      console.error('Error requesting verification:', error);
      toast({
        title: 'Request Failed',
        description: error.message || 'Failed to submit verification request',
        variant: 'destructive',
      });
      throw error;
    }
  };

  /**
   * Admin function: Verify collection on-chain
   * @param isVerified - True to verify, false to unverify
   */
  const verifyCollectionOnChain = async (isVerified: boolean) => {
    if (!address) {
      toast({
        title: 'Connect Wallet',
        description: 'Please connect your wallet',
        variant: 'destructive',
      });
      return;
    }

    try {
      toast({
        title: 'Verifying Collection',
        description: 'Sending transaction to blockchain...',
      });

      const hash = await writeContractAsync({
        address: OPEN_MARKET_CONFIG.address as `0x${string}`,
        abi: OPEN_MARKET_CONFIG.abi,
        functionName: 'setCollectionVerified',
        args: [collectionAddress as `0x${string}`, isVerified],
        account: address as `0x${string}`,
        chain: gravityChain,
      });

      toast({
        title: 'Transaction Submitted',
        description: 'Waiting for confirmation...',
      });

      // Wait a bit and refetch
      setTimeout(() => {
        refetchVerification();
      }, 3000);

      return hash;
    } catch (error: any) {
      console.error('Error verifying collection:', error);
      toast({
        title: 'Verification Failed',
        description: error.message || 'Failed to verify collection on-chain',
        variant: 'destructive',
      });
      throw error;
    }
  };

  /**
   * Admin function: Update verification request status in database
   * @param requestId - Verification request ID
   * @param status - New status (approved/rejected)
   * @param adminNotes - Optional admin notes
   */
  const updateVerificationRequest = async (
    requestId: string,
    status: 'approved' | 'rejected',
    adminNotes?: string
  ) => {
    if (!address) {
      toast({
        title: 'Connect Wallet',
        description: 'Please connect your wallet',
        variant: 'destructive',
      });
      return;
    }

    try {
      const { data, error } = await supabase
        .from('collection_verification_requests')
        .update({
          status,
          admin_notes: adminNotes,
          reviewed_at: new Date().toISOString(),
          reviewed_by_wallet: address.toLowerCase(),
        })
        .eq('id', requestId)
        .select()
        .single();

      if (error) throw error;

      toast({
        title: 'Request Updated',
        description: `Verification request ${status}`,
      });

      return data;
    } catch (error: any) {
      console.error('Error updating verification request:', error);
      toast({
        title: 'Update Failed',
        description: error.message || 'Failed to update verification request',
        variant: 'destructive',
      });
      throw error;
    }
  };

  return {
    isVerifiedOnChain: isVerifiedOnChain as boolean,
    isCheckingVerification,
    verificationRequest,
    isLoadingRequest,
    requestVerification,
    verifyCollectionOnChain,
    updateVerificationRequest,
    refetchVerification,
  };
}
