import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";
import { useAccount } from "wagmi";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import VerifiedBadge from "@/components/ui/verified-badge";
import { useUserData } from "@/hooks/useUserData";

interface VerificationPanelProps {
  profileAddress?: string;
}

export default function VerificationPanel({ profileAddress }: VerificationPanelProps) {
  const { address: connectedAddress } = useAccount();
  const rawAddress = profileAddress || connectedAddress;
  const address = rawAddress?.toLowerCase(); // Normalize to lowercase for DB queries
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isVerifying, setIsVerifying] = useState(false);

  // Use unified user data hook for better caching (auto-refresh every 30s)
  const { data: unifiedUserData } = useUserData(address);

  // Keep existing query for backward compatibility (can be removed later)
  const { data: userData, refetch } = useQuery({
    queryKey: ['userVerification', address],
    queryFn: async () => {
      if (!address) return null;
      
      const { data, error } = await supabase
        .from('users')
        .select('galxe_passport_verified, collections_deployed, discord_username, discord_id, display_name, avatar_url, banner_url, is_verified_creator, profile_completed')
        .eq('wallet_address', address)
        .single();

      if (error) {
        console.error('Error fetching user verification:', error);
        throw error;
      }
      return data;
    },
    enabled: !!address,
    staleTime: 10000, // 10 seconds
    refetchInterval: 30000, // Auto-refresh every 30 seconds
    refetchOnWindowFocus: true
  });

  // Fetch mint percentage for user's FIRST deployed collection only
  const { data: mintStats } = useQuery({
    queryKey: ['userFirstCollectionMintStats', address],
    queryFn: async () => {
      if (!address) return { mintPercentage: 0, totalMinted: 0, maxSupply: 0, hasCollection: false };
      
      // Get user's id first
      const { data: userRecord } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', address)
        .single();

      if (!userRecord) return { mintPercentage: 0, totalMinted: 0, maxSupply: 0, hasCollection: false };

      // Get the FIRST deployed collection (ordered by deployed_at)
      const { data: firstCollection } = await supabase
        .from('user_contracts')
        .select('total_minted, max_supply, contract_name')
        .eq('user_id', userRecord.id)
        .order('deployed_at', { ascending: true })
        .limit(1)
        .single();

      if (!firstCollection) return { mintPercentage: 0, totalMinted: 0, maxSupply: 0, hasCollection: false };

      const totalMinted = Number(firstCollection.total_minted) || 0;
      const maxSupply = Number(firstCollection.max_supply) || 0;
      
      // Match backend logic: max_supply must be >= 10 (excludes 1/1s and small editions)
      const isValidForVerification = maxSupply >= 10;
      const mintPercentage = isValidForVerification ? Math.round((totalMinted / maxSupply) * 100) : 0;

      return { 
        mintPercentage, 
        totalMinted, 
        maxSupply, 
        hasCollection: true,
        collectionName: firstCollection.contract_name,
        isValidForVerification
      };
    },
    enabled: !!address
  });

  // Poll verification status after requirements are met
  useEffect(() => {
    if (!userData || userData.is_verified_creator) return;

    const allRequirementsMet = 
      userData.profile_completed &&
      userData.galxe_passport_verified &&
      (userData.collections_deployed || 0) >= 1 &&
      userData.discord_username &&
      userData.discord_id &&
      (mintStats?.isValidForVerification && (mintStats?.mintPercentage || 0) >= 30);

    if (allRequirementsMet) {
      const pollInterval = setInterval(async () => {
        const result = await refetch();
        
        if (result.data?.is_verified_creator) {
          toast({
            title: "🎉 Congratulations!",
            description: "You are now a verified creator!",
          });
          
          clearInterval(pollInterval);
        }
      }, 2000);

      const timeout = setTimeout(() => clearInterval(pollInterval), 30000);
      
      return () => {
        clearInterval(pollInterval);
        clearTimeout(timeout);
      };
    }
  }, [userData, refetch, toast]);

  // Verify Galxe Passport
  const verifyGalxePassport = async () => {
    if (!connectedAddress) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet first",
        variant: "destructive"
      });
      return;
    }

    if (connectedAddress.toLowerCase() !== address) {
      toast({
        title: "Wrong wallet",
        description: "Please connect with the profile wallet to verify",
        variant: "destructive"
      });
      return;
    }

    setIsVerifying(true);
    try {
      const { data, error } = await supabase.functions.invoke('verify-galxe-passport', {
        body: { walletAddress: address }
      });

      if (error) throw error;

      if (data.verified) {
        const duration = 3000;
        const animationEnd = Date.now() + duration;
        const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 9999 };

        const randomInRange = (min: number, max: number) => {
          return Math.random() * (max - min) + min;
        };

        const interval: any = setInterval(() => {
          const timeLeft = animationEnd - Date.now();

          if (timeLeft <= 0) {
            return clearInterval(interval);
          }

          const particleCount = 50 * (timeLeft / duration);
        }, 250);

        toast({
          title: "✅ Galxe Passport Verified!",
          description: "Your Galxe passport has been verified successfully. Complete other requirements to become a verified creator.",
        });

        // Invalidate user data cache to refresh verification status
        queryClient.invalidateQueries({ queryKey: ['user-data', address] });
        queryClient.invalidateQueries({ queryKey: ['userVerification', address] });
        queryClient.invalidateQueries({ queryKey: ['galxePassport', address] });
        refetch();
      } else {
        toast({
          title: "Verification failed",
          description: data.message,
          variant: "destructive"
        });
      }

      refetch();
    } catch (error: any) {
      console.error('Verification error:', error);
      toast({
        title: "Verification failed",
        description: error.message || "Failed to verify Galxe Passport",
        variant: "destructive"
      });
    } finally {
      setIsVerifying(false);
    }
  };

  // Apply for Verification - Manual trigger
  const applyForVerification = async () => {
    if (!address || !userData) {
      toast({
        title: "Error",
        description: "Please connect your wallet first",
        variant: "destructive"
      });
      return;
    }

    // Check all requirements (must match database trigger exactly)
    const allRequirementsMet = 
      userData.profile_completed &&
      userData.galxe_passport_verified &&
      (userData.collections_deployed || 0) >= 1 &&
      userData.discord_username &&
      userData.discord_id &&
      (mintStats?.isValidForVerification && (mintStats?.mintPercentage || 0) >= 30);

    if (!allRequirementsMet) {
      toast({
        title: "Requirements not met",
        description: "Please complete all verification requirements first",
        variant: "destructive"
      });
      return;
    }

    setIsVerifying(true);
    try {
      // Trigger a simple update to fire the database trigger
      // The trigger will automatically set is_verified_creator=true
      const { error } = await supabase
        .from('users')
        .update({ 
          updated_at: new Date().toISOString()
        })
        .eq('wallet_address', address);

      if (error) throw error;

      // Poll for verification to complete
      let verified = false;
      for (let i = 0; i < 10; i++) {
        await new Promise(resolve => setTimeout(resolve, 500));
        const result = await refetch();
        if (result.data?.is_verified_creator) {
          verified = true;
          break;
        }
      }

      if (verified) {
        // confetti({
        //   particleCount: 100,
        //   spread: 70,
        //   origin: { y: 0.6 }
        // });

        toast({
          title: "🎉 Congratulations!",
          description: "You are now a verified creator!",
        });
      } else {
        toast({
          title: "Processing",
          description: "Your verification is being processed. Please refresh in a moment.",
        });
      }
    } catch (error: any) {
      console.error('Error applying for verification:', error);
      toast({
        title: "Verification failed",
        description: error.message || "Failed to apply for verification",
        variant: "destructive"
      });
    } finally {
      setIsVerifying(false);
    }
  };
  const requirements: Array<{
    title: string;
    met: boolean;
    note: string;
    sub?: string[];
  }> = [
    {
      title: "Complete your profile",
      met: !!userData?.profile_completed,
      note: userData?.profile_completed 
        ? "Profile completed" 
        : "Add display name, avatar URL, and banner URL"
    },
    {
      title: "Verify your Galxe Passport",
      met: !!userData?.galxe_passport_verified,
      note: userData?.galxe_passport_verified 
        ? "Verified successfully" 
        : "Required to deploy collections"
    },
    {
      title: "Deploy at least 1 collection",
      met: (userData?.collections_deployed || 0) >= 1,
      note: `${userData?.collections_deployed || 0}/1 collections deployed`
    },
    {
      title: "Mint at least 30% of first collection",
      met: (userData?.collections_deployed || 0) >= 1 && mintStats?.isValidForVerification && (mintStats?.mintPercentage || 0) >= 30,
      note: (userData?.collections_deployed || 0) >= 1
        ? mintStats?.maxSupply && mintStats.maxSupply < 10
          ? `Collection too small (${mintStats.maxSupply} supply). Need max_supply ≥ 10`
          : `${mintStats?.mintPercentage || 0}% minted (${mintStats?.totalMinted || 0}/${mintStats?.maxSupply || 0} NFTs)`
        : "0/0 - Deploy a collection first (max_supply must be ≥ 10)"
    },
    {
      title: "Connect Discord account",
      met: !!(userData?.discord_username && userData?.discord_id),
      note: userData?.discord_username && userData?.discord_id
        ? `Connected as ${userData.discord_username}` 
        : "Connect both Discord username and ID from Profile Settings"
    }
  ];
  return <div className="space-y-6 w-full max-w-4xl mx-auto">
      <Card className="border border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Creator Verification
            {userData?.is_verified_creator && (
              <VerifiedBadge size="lg" showText />
            )}
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="bg-lumio-surface/50 p-4 rounded-lg space-y-2 text-sm">
            <p className="font-semibold">To Deploy Collections:</p>
            <p className="text-muted-foreground">✓ Complete your profile</p>
            <p className="text-muted-foreground">✓ Verify your Galxe Passport</p>
            
            <p className="font-semibold mt-3">To Get Verified Badge:</p>
            <p className="text-muted-foreground">You must pass ALL checkmarks below. The verified badge appears next to your account name across the platform.</p>
            <p className="text-muted-foreground text-xs mt-2">Note: First collection must have max_supply ≥ 10 for the mint percentage requirement (excludes 1/1s and small editions).</p>
          </div>

          <p className="text-sm text-muted-foreground">
            Applying for account verification will also send any eligible collections for badge review. Creators don't
            need to separately apply for account verification and collection badging.
          </p>

          {/* Requirements Display */}
          <div className="border rounded-lg divide-y divide-border/50">
            {requirements.map((req, i) => <div key={i} className="flex justify-between items-start p-4">
                <div>
                  <h3 className="font-medium">{req.title}</h3>
                  {req.sub && <ul className="text-xs text-muted-foreground mt-1 list-disc ml-4 space-y-1">
                      {req.sub.map((s, j) => <li key={j}>{s}</li>)}
                    </ul>}
                  {req.note && <p className="text-xs text-muted-foreground mt-1">{req.note}</p>}
                </div>

                <div className="flex items-center gap-2">
                  {req.met ? (
                    <>
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <Badge variant="secondary" className="bg-green-500/10 text-green-600 border-green-500/20">
                        MET
                      </Badge>
                    </>
                  ) : isVerifying && req.title === "Verify your Galxe Passport" ? (
                    <>
                      <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
                      <Badge variant="outline" className="text-blue-500 border-blue-500/30">
                        Checking...
                      </Badge>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-red-500" />
                      <Badge variant="outline" className="text-muted-foreground">
                        NOT MET
                      </Badge>
                    </>
                  )}
                </div>
              </div>)}
          </div>

          {/* Verification Actions */}
          <div className="flex gap-3 pt-3">
            <Button 
              onClick={verifyGalxePassport} 
              disabled={isVerifying || !address}
              variant="outline"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Verifying...
                </>
              ) : (
                "Verify Galxe Passport"
              )}
            </Button>

            <Button 
              onClick={applyForVerification} 
              disabled={isVerifying || !address || userData?.is_verified_creator}
            >
              {isVerifying ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : userData?.is_verified_creator ? (
                <>
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Verified Creator
                </>
              ) : (
                "Apply for Verification"
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>;
}