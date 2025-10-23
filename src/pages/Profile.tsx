/* Full corrected src/pages/Profile.tsx
   - Adds on-chain metadata resolution for listed NFTs using the same approach as the wallet flow:
     - Attempt DB fallback (supabase nfts table)
     - If not available, query the NFT contract tokenURI on-chain via wagmi publicClient
     - Handle ipfs://, /ipfs/, data:application/json;base64 and multiple IPFS gateways (dweb.link, cloudflare, ipfs.io)
     - If contract uses base_uri stored in user_contracts, try composing baseURI + tokenId + ".json"
   - Keeps the DB fallback and adds on-chain fallback so metadata displays reliably in Listed tab.
   - Adds simple delist (already calls marketplace.delistNFT) and optimistic local removal UX.
   - Fully commented for clarity.
*/

import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { useWallet } from "@/hooks/useWallet";
import { supabase } from "@/integrations/supabase/client";
import { useUserDataByWallet } from "@/hooks/useSecureUserData";
import { useQuery } from "@tanstack/react-query";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProfileNFTCard } from "@/components/ui/profile-nft-card";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { ProfileSidebar } from "@/components/profile/ProfileSidebar";
import { ProfileSettings } from "@/components/profile/ProfileSettings";
import { LiveMintInterface } from "@/components/profile/LiveMintInterface";
import { AuctionInterface } from "@/components/profile/AuctionInterface";
import { UnifiedNFTCreationInterface } from "@/components/nft/UnifiedNFTCreationInterface";
import { DeployedContracts } from "@/components/profile/DeployedContracts";
import { Edit, Plus, Globe, MessageCircle, Twitter, Instagram, DollarSign } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useUserStats } from "@/hooks/useUserStats";
import { FollowersModal } from "@/components/profile/FollowersModal";
import { SyncMintedNFTs } from "@/components/profile/SyncMintedNFTs";
import { useFollow } from "@/hooks/useFollow";
import { useWalletNFTs } from "@/hooks/useWalletNFTs";
import { useUserContracts } from "@/hooks/useUserContracts";
import { useUserMarketplaceListings } from "@/hooks/useUserMarketplaceListings";
import { useMarketplace } from "@/hooks/useMarketplace";
import { formatEther } from "viem";

// Wagmi public client to read contracts on-chain (same as useWalletNFTs)
import { usePublicClient } from "wagmi";
// NFT_COLLECTION_ABI is defined in src/config/contracts.ts and used across hooks
import { NFT_COLLECTION_ABI } from "@/config/contracts";

export default function Profile() {
  const { address } = useParams();
  const { user: currentUser, address: currentAddress, refreshUser } = useWallet();
  const { toast } = useToast();
  const [collections, setCollections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState("overview");
  const [editForm, setEditForm] = useState({
    display_name: "",
    bio: "",
    avatar_url: "",
    banner_url: "",
    website_url: "",
    twitter_url: "",
    instagram_url: "",
  });
  const isOwnProfile =
    !address || (address && currentAddress && address.toLowerCase() === currentAddress.toLowerCase());
  const targetAddress = address || currentAddress;
  const { data: userStats } = useUserStats(targetAddress || "");
  const { following } = useFollow();

  // Use secure data hooks
  const { data: profileUser, isLoading: isLoadingProfile } = useUserDataByWallet(targetAddress);

  // Fetch wallet NFTs from blockchain (read directly from user's wallet)
  const { contracts } = useUserContracts();
  const { nfts: walletNFTs, loading: isLoadingWalletNFTs } = useWalletNFTs(targetAddress);

  // Fetch user's marketplace listings and auctions
  const {
    listings: userListings,
    auctions: userAuctions,
    loading: isLoadingMarketplace,
  } = useUserMarketplaceListings(targetAddress);

  // Marketplace functions (delist, buy, etc.)
  const marketplace = useMarketplace();

  // Wagmi public client for on-chain reads (used for tokenURI)
  const publicClient = usePublicClient();

  // Local copy of listings so we can update UI optimistically and enrich metadata
  const [localUserListings, setLocalUserListings] = useState<any[]>([]);
  useEffect(() => {
    // initialize local state when hook updates (defensive copy)
    setLocalUserListings(userListings ? [...userListings] : []);
  }, [userListings]);

  // Keep track of "delisting" state for UX
  const [delistingSet, setDelistingSet] = useState<Record<string, boolean>>({});

  // ---------------------------
  // Helpers: IPFS & metadata fetch
  // ---------------------------
  // Try multiple gateways — ipfs.io can be flaky / rate-limited; dweb.link and cloudflare are good fallbacks
  const ipfsGateways = [
    (cidOrPath: string) => `https://dweb.link/ipfs/${cidOrPath}`,
    (cidOrPath: string) => `https://cloudflare-ipfs.com/ipfs/${cidOrPath}`,
    (cidOrPath: string) => `https://ipfs.io/ipfs/${cidOrPath}`,
  ];

  // Normalize image field inside metadata
  const normalizeMetadataImage = (metadata: any) => {
    if (!metadata) return metadata;
    let img = metadata.image || metadata.image_url || metadata.imageURI || null;
    if (!img) return metadata;

    if (typeof img === "object") {
      img = img.uri || img.url || img.image || JSON.stringify(img);
    }

    if (typeof img === "string") {
      if (img.startsWith("ipfs://")) img = img.replace(/^ipfs:\/\//, "https://dweb.link/ipfs/");
      if (img.startsWith("/ipfs/")) img = `https://dweb.link${img}`;
      metadata.image = img;
    }

    return metadata;
  };

  // Fetch metadata JSON from a URL (tries a direct fetch; does not try gateways here)
  const fetchJson = async (url: string) => {
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status} when fetching ${url}`);
    return await res.json();
  };

  // Attempt to resolve tokenURI into metadata JSON. Handles:
  // - data:application/json;base64,...
  // - ipfs://CID/path
  // - /ipfs/CID/... (prefix)
  // - plain http(s) URLs
  // - raw JSON string
  const resolveTokenURIToMetadata = async (
    rawTokenURI: string | null | undefined,
    collectionAddress?: string,
    tokenId?: bigint | number | string,
  ) => {
    if (!rawTokenURI) {
      // If tokenURI empty, try using base_uri from DB (user_contracts)
      if (collectionAddress && tokenId !== undefined) {
        try {
          const { data: contractRow } = await supabase
            .from("user_contracts")
            .select("base_uri")
            .eq("contract_address", String(collectionAddress).toLowerCase())
            .limit(1)
            .maybeSingle();
          if (contractRow?.base_uri) {
            const baseUri = contractRow.base_uri;
            // Ensure ends with slash
            const normalized = baseUri.endsWith("/") ? baseUri : `${baseUri}/`;
            const numericTokenId = typeof tokenId === "bigint" ? Number(tokenId) : Number(tokenId);
            const tokenUriCandidate = `${normalized}${numericTokenId}.json`;
            return await fetchJson(tokenUriCandidate);
          }
        } catch (err) {
          // fallthrough to null
        }
      }
      return null;
    }

    let tokenURI = String(rawTokenURI);

    // If tokenURI seems to be a hex-encoded result (rare if using publicClient.readContract) skip — most calls return string
    // Handle JSON string inline
    if (tokenURI.trim().startsWith("{")) {
      try {
        return JSON.parse(tokenURI);
      } catch (err) {
        // fallthrough
      }
    }

    // data:application/json;base64,<b64>
    if (tokenURI.startsWith("data:application/json;base64,")) {
      try {
        const b64 = tokenURI.split(",")[1];
        const jsonStr = typeof atob === "function" ? atob(b64) : Buffer.from(b64, "base64").toString("utf8");
        return JSON.parse(jsonStr);
      } catch (err) {
        throw new Error("Failed to parse data:application/json;base64 tokenURI");
      }
    }

    // IPFS variants
    if (tokenURI.startsWith("ipfs://")) {
      // remove ipfs:// prefix
      let path = tokenURI.replace(/^ipfs:\/\//, "");
      // Some URIs include ipfs/ prefix redundantly; normalize
      path = path.replace(/^ipfs\//, "");
      let lastErr: any;
      for (const g of ipfsGateways) {
        try {
          return await fetchJson(g(path));
        } catch (err) {
          lastErr = err;
        }
      }
      throw lastErr || new Error("IPFS fetch failed for tokenURI");
    }

    if (tokenURI.startsWith("/ipfs/")) {
      const cidPath = tokenURI.replace(/^\/ipfs\//, "");
      // try gateways
      let lastErr: any;
      for (const g of ipfsGateways) {
        try {
          return await fetchJson(g(cidPath));
        } catch (err) {
          lastErr = err;
        }
      }
      throw lastErr || new Error("IPFS fetch failed for /ipfs/ path");
    }

    // HTTP(S)
    if (tokenURI.startsWith("http://") || tokenURI.startsWith("https://")) {
      return await fetchJson(tokenURI);
    }

    // Otherwise unknown format: return null
    return null;
  };

  // Try DB fallback first; if not present, try on-chain tokenURI resolution
  const fetchMetadataForListing = async (collectionAddress: string, tokenId: bigint | number | string) => {
    // 1) DB fallback
    try {
      const numericTokenId = typeof tokenId === "bigint" ? Number(tokenId) : Number(tokenId);
      const { data: dbNft } = await supabase
        .from("nfts")
        .select("*")
        .eq("contract_address", String(collectionAddress).toLowerCase())
        .eq("token_id", numericTokenId)
        .limit(1)
        .maybeSingle();

      if (dbNft) {
        return {
          name: dbNft.name || null,
          description: dbNft.description || null,
          image: (dbNft.image_url as string) || null,
          attributes: (dbNft.attributes as any) || null,
        };
      }
    } catch (err) {
      console.error("DB fallback error while fetching listing metadata:", err);
    }

    // 2) On-chain tokenURI
    try {
      if (!publicClient) {
        // publicClient might not be ready; return null
        return null;
      }

      // Read tokenURI from the collection contract
      // Note: tokenId must be BigInt for readContract
      const tokenIdBig = typeof tokenId === "bigint" ? tokenId : BigInt(Number(tokenId));
      // Use readContract to call tokenURI
      // @ts-ignore - typing can be fuzzy, but this is acceptable for readContract usage
      const tokenURIResult = await publicClient.readContract({
        address: collectionAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        functionName: "tokenURI",
        args: [tokenIdBig],
      });

      let tokenURI = tokenURIResult as unknown as string | null | undefined;

      // If tokenURI is falsy, try base_uri from user_contracts table (on-chain may store baseURI separately)
      if (!tokenURI) {
        try {
          const { data: contractRow } = await supabase
            .from("user_contracts")
            .select("base_uri")
            .eq("contract_address", String(collectionAddress).toLowerCase())
            .limit(1)
            .maybeSingle();
          if (contractRow?.base_uri) {
            const normalized = contractRow.base_uri.endsWith("/") ? contractRow.base_uri : `${contractRow.base_uri}/`;
            tokenURI = `${normalized}${Number(tokenId)}.json`;
          }
        } catch (err) {
          // ignore and continue
        }
      }

      if (!tokenURI) return null;

      // Resolve tokenURI into metadata
      const metadata = await resolveTokenURIToMetadata(tokenURI, collectionAddress, tokenIdBig);
      if (!metadata) return null;
      return normalizeMetadataImage(metadata);
    } catch (err) {
      console.error("On-chain metadata fetch failed for", collectionAddress, tokenId, err);
      return null;
    }
  };

  // When localUserListings changes, fill missing metadata:
  // Try DB fallback (already present in fetchMetadataForListing) and then on-chain resolution.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!localUserListings?.length) return;

      // Process listings sequentially to avoid burst network requests and rate limits
      for (let i = 0; i < localUserListings.length; i++) {
        if (cancelled) return;
        const listing = localUserListings[i];
        if (!listing) continue;
        // If already has metadata skip
        if (listing.metadata) continue;

        try {
          const meta = await fetchMetadataForListing(listing.collection, listing.tokenId);
          if (meta && !cancelled) {
            setLocalUserListings((prev) => {
              const copy = [...prev];
              if (copy[i]) copy[i] = { ...copy[i], metadata: meta };
              return copy;
            });
          }
        } catch (err) {
          console.error("Failed to enrich listing metadata:", err);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localUserListings?.length, publicClient]);

  // handle delist by calling marketplace.delistNFT and optimistically removing the listing from local view
  const handleDelist = async (collectionAddress: string, tokenId: bigint | number | string) => {
    const key = `${collectionAddress}-${tokenId.toString()}`;
    try {
      setDelistingSet((s) => ({ ...s, [key]: true }));
      await marketplace.delistNFT(collectionAddress, typeof tokenId === "bigint" ? tokenId : BigInt(tokenId));
      toast({
        title: "Delisted",
        description: `NFT ${tokenId.toString()} removed from marketplace`,
      });
      // Optimistically remove from local listings
      setLocalUserListings((prev) => prev.filter((p) => `${p.collection}-${p.tokenId.toString()}` !== key));
    } catch (err: any) {
      console.error("Delist failed:", err);
      toast({
        title: "Delist failed",
        description: err?.message || "Failed to delist NFT",
        variant: "destructive",
      });
    } finally {
      setDelistingSet((s) => ({ ...s, [key]: false }));
    }
  };

  useEffect(() => {
    console.log("🌐 walletNFTs:", walletNFTs);
    console.log("⏳ isLoadingWalletNFTs:", isLoadingWalletNFTs);
  }, [walletNFTs, isLoadingWalletNFTs]);

  // Fetch NFTs and activities using regular queries with real-time updates
  const {
    data: nfts = [],
    isLoading: isLoadingNFTs,
    refetch: refetchNFTs,
  } = useQuery({
    queryKey: ["userNFTs", targetAddress],
    queryFn: async () => {
      if (!targetAddress || !profileUser?.id) return [];
      const { data, error } = await supabase
        .from("nfts")
        .select("*")
        .eq("owner_id", profileUser.id)
        .order("created_at", {
          ascending: false,
        });
      if (error) throw error;
      return data || [];
    },
    enabled: !!targetAddress && !!profileUser?.id,
  });

  // Real-time subscription for NFTs
  useEffect(() => {
    if (!profileUser?.id) return;
    const channel = supabase
      .channel("nfts-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "nfts",
          filter: `owner_id=eq.${profileUser.id}`,
        },
        (payload) => {
          console.log("NFT change detected:", payload);
          refetchNFTs();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [profileUser?.id, refetchNFTs]);

  const { data: activities = [], isLoading: isLoadingActivity } = useQuery({
    queryKey: ["userActivities", targetAddress],
    queryFn: async () => {
      if (!targetAddress || !profileUser?.id) return [];
      const { data, error } = await supabase
        .from("activities")
        .select("*")
        .eq("user_id", profileUser.id)
        .order("created_at", {
          ascending: false,
        })
        .limit(50);
      if (error) throw error;
      return data || [];
    },
    enabled: !!targetAddress && !!profileUser?.id,
  });

  // Update loading state based on queries
  useEffect(() => {
    setLoading(isLoadingProfile || isLoadingNFTs || isLoadingWalletNFTs);
  }, [isLoadingProfile, isLoadingNFTs, isLoadingWalletNFTs]);

  useEffect(() => {
    if (targetAddress && targetAddress !== "undefined") {
      fetchCollections();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetAddress]);

  const fetchCollections = async () => {
    if (!targetAddress || targetAddress === "undefined" || !profileUser?.id) {
      return;
    }
    try {
      const { data: collectionData, error: collectionError } = await supabase
        .from("collections")
        .select("*")
        .eq("creator_id", profileUser.id)
        .order("created_at", {
          ascending: false,
        });
      if (collectionError) {
        console.error("Error fetching collections:", collectionError);
      } else {
        setCollections(collectionData || []);
      }
    } catch (error) {
      console.error("Error fetching collections:", error);
    }
  };

  // Update edit form when profile user changes
  useEffect(() => {
    if (profileUser && isOwnProfile) {
      setEditForm({
        display_name: profileUser.display_name || "",
        bio: profileUser.bio || "",
        avatar_url: profileUser.avatar_url || "",
        banner_url: profileUser.banner_url || "",
        website_url: profileUser.website_url || "",
        twitter_url: profileUser.twitter_url || "",
        instagram_url: profileUser.instagram_url || "",
      });
    }
  }, [profileUser, isOwnProfile]);

  const handleUpdateProfile = async (data: any) => {
    if (!profileUser) return;
    try {
      const { error } = await supabase.from("users").update(data).eq("wallet_address", currentAddress);
      if (error) {
        console.error("Error updating profile:", error);
        toast({
          title: "Error",
          description: "Failed to update profile",
          variant: "destructive",
        });
      } else {
        if (isOwnProfile && refreshUser) {
          await refreshUser();
        }
        toast({
          title: "Success",
          description: "Profile updated successfully",
        });
      }
    } catch (error) {
      console.error("Error updating profile:", error);
      toast({
        title: "Error",
        description: "Failed to update profile",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">Loading profile...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!profileUser && targetAddress && targetAddress !== "undefined") {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center py-16">
            <h2 className="text-xl sm:text-2xl font-bold mb-4">Profile not found</h2>
            <p className="text-sm sm:text-base text-muted-foreground mb-8 px-4">
              This user doesn't exist or hasn't connected their wallet yet.
            </p>
            <Button onClick={() => window.history.back()}>Go Back</Button>
          </div>
        </div>
      </div>
    );
  }

  if (!targetAddress || targetAddress === "undefined") {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center py-16">
            <h2 className="text-xl sm:text-2xl font-bold mb-4">Connect Wallet Required</h2>
            <p className="text-sm sm:text-base text-muted-foreground mb-8 px-4">
              Please connect your wallet to view your profile.
            </p>
            <Button onClick={() => (window.location.href = "/")}>Go Home</Button>
          </div>
        </div>
      </div>
    );
  }

  // Handle private profiles
  if (profileUser?.profile_visibility === "private" && !isOwnProfile) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
          <div className="text-center py-16">
            <h2 className="text-xl sm:text-2xl font-bold mb-4">Private Profile</h2>
            <p className="text-sm sm:text-base text-muted-foreground mb-8 px-4">This profile is set to private.</p>
            <Button onClick={() => window.history.back()}>Go Back</Button>
          </div>
        </div>
      </div>
    );
  }

  const renderContent = () => {
    switch (activeView) {
      case "contracts":
        return <DeployedContracts walletAddress={targetAddress} />;
      case "settings":
        return <ProfileSettings profileUser={profileUser} onUpdateProfile={handleUpdateProfile} />;
      case "create":
        return <UnifiedNFTCreationInterface />;
      case "auction":
        return <AuctionInterface />;
      default:
        return (
          <div className="space-y-8 w-full">
            {/* Profile Header */}
            <div className="relative">
              {/* Banner */}
              <div className="h-48 md:h-64 w-[500] bg-gradient-to-r from-lumio-primary to-lumio-secondary rounded-lg mb-6 relative overflow-hidden">
                {profileUser?.banner_url ? (
                  <img
                    src={profileUser.banner_url}
                    alt="Profile banner"
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-r from-lumio-primary to-lumio-secondary" />
                )}
              </div>

              {/* Profile Info */}
              <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4 sm:gap-6 -mt-16 relative z-10 px-4 sm:px-0">
                <div className="w-24 h-24 sm:w-32 sm:h-32 bg-lumio-surface border-4 border-background rounded-full overflow-hidden">
                  {profileUser?.avatar_url ? (
                    <img src={profileUser.avatar_url} alt="Profile avatar" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-lumio-primary to-lumio-secondary flex items-center justify-center text-lg sm:text-2xl font-bold text-white">
                      {profileUser?.display_name?.[0] || "U"}
                    </div>
                  )}
                </div>

                <div className="flex-1 w-full">
                  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold">
                          {profileUser?.display_name || `User_${targetAddress?.substring(0, 8)}`}
                        </h1>
                        {profileUser?.is_verified_creator && (
                          <img
                            src="/src/assets/verified.png"
                            alt="Verified Creator"
                            className="h-5 w-5 sm:h-6 sm:w-6"
                          />
                        )}
                      </div>
                      {profileUser?.wallet_address && (
                        <p className="text-muted-foreground mb-2 font-mono text-sm">
                          {profileUser.wallet_address.substring(0, 6)}...{profileUser.wallet_address.substring(38)}
                        </p>
                      )}
                      {!profileUser?.wallet_address && !isOwnProfile && (
                        <p className="text-muted-foreground mb-2 text-sm">Wallet address hidden</p>
                      )}
                      {profileUser?.bio && <p className="text-foreground max-w-2xl">{profileUser.bio}</p>}
                      {!profileUser?.bio && !isOwnProfile && profileUser?.privacy_settings?.show_bio === false && (
                        <p className="text-muted-foreground text-sm italic">Bio hidden by user</p>
                      )}

                      {/* Social Links */}
                      <div className="flex gap-3 mt-4">
                        {profileUser?.privacy_settings?.show_social_links !== false && (
                          <>
                            {profileUser?.website_url && (
                              <Button variant="ghost" size="sm" asChild>
                                <a href={profileUser.website_url} target="_blank" rel="noopener noreferrer">
                                  <Globe className="w-4 h-4" />
                                </a>
                              </Button>
                            )}
                            {profileUser?.twitter_url && (
                              <Button variant="ghost" size="sm" asChild>
                                <a href={profileUser.twitter_url} target="_blank" rel="noopener noreferrer">
                                  <Twitter className="w-4 h-4" />
                                </a>
                              </Button>
                            )}
                            {profileUser?.instagram_url && (
                              <Button variant="ghost" size="sm" asChild>
                                <a href={profileUser.instagram_url} target="_blank" rel="noopener noreferrer">
                                  <Instagram className="w-4 h-4" />
                                </a>
                              </Button>
                            )}
                          </>
                        )}
                        {profileUser?.privacy_settings?.show_social_links === false && !isOwnProfile && (
                          <p className="text-muted-foreground text-sm italic">Social links hidden by user</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 md:grid-cols-5 gap-4">
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold text-lumio-primary">
                    {walletNFTs.length || userStats?.totalNFTs || nfts.length}
                  </div>
                  <div className="text-sm text-muted-foreground">NFTs</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold text-lumio-primary">{collections.length}</div>
                  <div className="text-sm text-muted-foreground">Collections</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold text-lumio-primary">
                    {userStats?.totalSales || nfts.filter((nft) => nft.is_listed).length}
                  </div>
                  <div className="text-sm text-muted-foreground">Sales</div>
                </CardContent>
              </Card>
              <FollowersModal userAddress={targetAddress || ""}>
                <Card className="cursor-pointer hover:shadow-md transition-shadow">
                  <CardContent className="p-4 text-center">
                    <div className="text-2xl font-bold text-lumio-primary">{userStats?.followers || 0}</div>
                    <div className="text-sm text-muted-foreground">Followers</div>
                  </CardContent>
                </Card>
              </FollowersModal>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold text-lumio-primary">
                    {userStats?.totalVolume?.toFixed(1) || "0"}G
                  </div>
                  <div className="text-sm text-muted-foreground">Volume</div>
                </CardContent>
              </Card>
            </div>

            {/* Tabs */}
            <Tabs defaultValue="nfts" className="w-full">
              <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4">
                <TabsTrigger value="nfts" className="text-xs sm:text-sm">
                  NFTs ({walletNFTs.length})
                </TabsTrigger>
                <TabsTrigger value="collections" className="text-xs sm:text-sm">
                  Collections ({collections.length})
                </TabsTrigger>
                <TabsTrigger value="listed" className="text-xs sm:text-sm">
                  Listed ({(localUserListings?.length || 0) + userAuctions.length})
                </TabsTrigger>
                <TabsTrigger value="activity" className="text-xs sm:text-sm">
                  Activity
                </TabsTrigger>
              </TabsList>

              {/* NFTs tab unchanged - still uses wallet metadata */}
              <TabsContent value="nfts" className="mt-6">
                {isLoadingWalletNFTs ? (
                  <div className="text-center py-16">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                    <p className="text-muted-foreground">Loading NFTs from blockchain...</p>
                  </div>
                ) : profileUser?.profile_visibility === "private" && !isOwnProfile ? (
                  <div className="text-center py-16">
                    <p className="text-muted-foreground">This profile is private</p>
                  </div>
                ) : profileUser?.privacy_settings?.show_nft_collection === false && !isOwnProfile ? (
                  <div className="text-center py-16">
                    <p className="text-muted-foreground">NFT collection hidden by user</p>
                  </div>
                ) : walletNFTs.length > 0 ? (
                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground">Showing {walletNFTs.length} NFTs from wallet</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
                      {walletNFTs.map((walletNft) => (
                        <div key={`${walletNft.contract_address}-${walletNft.token_id}`} className="aspect-square">
                          <ProfileNFTCard
                            nft={{
                              id: `${walletNft.contract_address}-${walletNft.token_id}`,
                              name: walletNft.name,
                              description: walletNft.description,
                              image_url: walletNft.image_url,
                              token_id: parseInt(walletNft.token_id),
                              contract_address: walletNft.contract_address,
                              owner_id: profileUser?.id || "",
                              creator_id: profileUser?.id || "",
                              attributes: walletNft.attributes,
                              price: null,
                              is_listed: false,
                              created_at: new Date().toISOString(),
                            }}
                            showActions={isOwnProfile}
                            canSell={isOwnProfile}
                            onUpdate={() => {}}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-16">
                    <p className="text-muted-foreground">No NFTs found in wallet</p>
                  </div>
                )}
              </TabsContent>

              {/* Collections tab (unchanged) */}
              <TabsContent value="collections" className="mt-6">
                {contracts.length > 0 ? (
                  <div className="grid grid-cols-1  sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                    {contracts.map((contract) => (
                      <Card key={contract.contract_id} className="overflow-hidden bg-lumio-surface border-border">
                        <div className="aspect-video bg-gradient-to-br from-lumio-primary to-lumio-secondary relative flex items-center justify-center">
                          <div className="text-center text-white p-4">
                            <h4 className="text-2xl font-bold">{contract.contract_symbol}</h4>
                          </div>
                        </div>
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between mb-2">
                            <h3 className="font-semibold">{contract.contract_name}</h3>
                            {contract.is_verified && (
                              <Badge variant="default" className="text-xs">
                                Verified
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground mb-3">
                            {contract.contract_address.slice(0, 6)}...{contract.contract_address.slice(-4)}
                          </p>
                          <div className="grid grid-cols-2 gap-2 text-sm mb-3">
                            <div>
                              <p className="text-muted-foreground text-xs">Minted</p>
                              <p className="font-semibold">
                                {contract.total_minted}/{contract.max_supply}
                              </p>
                            </div>
                            <div>
                              <p className="text-muted-foreground text-xs">Price</p>
                              <p className="font-semibold">{contract.mint_price} G</p>
                            </div>
                          </div>
                          <div className="flex items-center justify-between">
                            <Badge variant={contract.is_public ? "default" : "secondary"} className="text-xs">
                              {contract.is_public ? "Public" : "Private"}
                            </Badge>
                            {isOwnProfile && (
                              <a
                                href={`https://explorer.gravity.xyz/address/${contract.contract_address}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-primary hover:underline"
                              >
                                View →
                              </a>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-16">
                    <p className="text-muted-foreground mb-4">No collections found</p>
                    {isOwnProfile && (
                      <Button onClick={() => setActiveView("create")}>Deploy your first collection</Button>
                    )}
                  </div>
                )}
              </TabsContent>

              {/* Listed tab - improved handling and Delist button */}
              <TabsContent value="listed" className="mt-6">
                {isLoadingMarketplace ? (
                  <div className="text-center py-16">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                    <p className="text-muted-foreground">Loading marketplace listings...</p>
                  </div>
                ) : localUserListings.length > 0 || userAuctions.length > 0 ? (
                  <div className="space-y-6">
                    {/* Active Listings */}
                    {localUserListings.length > 0 && (
                      <div className="space-y-4">
                        <h3 className="text-lg font-semibold">Buy Now Listings ({localUserListings.length})</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
                          {localUserListings.map((listing) => {
                            const key = `${listing.collection}-${listing.tokenId.toString()}`;
                            const isOwner =
                              currentAddress &&
                              listing.seller &&
                              currentAddress.toLowerCase() === listing.seller.toLowerCase();
                            const priceG = (Number(listing.price) / 1e18).toFixed(4);
                            return (
                              <div
                                key={key}
                                className="bg-lumio-surface border border-border rounded-lg overflow-hidden hover:shadow-lg transition-shadow"
                              >
                                {/* Metadata image if available */}
                                {listing.metadata?.image ? (
                                  <img
                                    src={listing.metadata.image}
                                    alt={listing.metadata.name || `NFT #${listing.tokenId}`}
                                    className="w-full h-64 object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-64 bg-muted/40 flex items-center justify-center">
                                    <span className="text-muted-foreground">NFT #{listing.tokenId}</span>
                                  </div>
                                )}

                                <div className="p-4">
                                  <h4 className="font-semibold mb-2">
                                    {listing.metadata?.name || `NFT #${listing.tokenId}`}
                                  </h4>
                                  {listing.metadata?.description && (
                                    <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                                      {listing.metadata.description}
                                    </p>
                                  )}
                                  <div className="flex items-center justify-between mb-3">
                                    <span className="text-sm text-muted-foreground">Price</span>
                                    <span className="font-semibold">{priceG} G</span>
                                  </div>

                                  {/* If the current user is the seller show a Delist button */}
                                  {isOwner && (
                                    <div className="flex gap-2">
                                      <Button
                                        variant="outline"
                                        className="flex-1"
                                        onClick={() => handleDelist(listing.collection, listing.tokenId)}
                                        disabled={!!delistingSet[key]}
                                      >
                                        {delistingSet[key] ? "Delisting..." : "Delist"}
                                      </Button>
                                    </div>
                                  )}

                                  {/* If metadata missing show a hint */}
                                  {!listing.metadata && (
                                    <p className="text-xs text-muted-foreground mt-2 italic">
                                      Metadata unavailable — attempting on-chain & DB fallback
                                    </p>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Active Auctions (minimal display with metadata fallback) */}
                    {userAuctions.length > 0 && (
                      <div className="space-y-4">
                        <h3 className="text-lg font-semibold">Auctions ({userAuctions.length})</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
                          {userAuctions.map((auction) => {
                            const key = `${auction.collection}-${auction.tokenId.toString()}`;
                            const minBidG = (Number(auction.minBid) / 1e18).toFixed(4);
                            return (
                              <div
                                key={key}
                                className="bg-lumio-surface border border-border rounded-lg overflow-hidden hover:shadow-lg transition-shadow"
                              >
                                {auction.metadata?.image ? (
                                  <img
                                    src={auction.metadata.image}
                                    alt={auction.metadata.name || `NFT #${auction.tokenId}`}
                                    className="w-full h-64 object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-64 bg-muted/40 flex items-center justify-center">
                                    <span className="text-muted-foreground">NFT #{auction.tokenId}</span>
                                  </div>
                                )}
                                <div className="p-4">
                                  <h4 className="font-semibold mb-2">
                                    {auction.metadata?.name || `NFT #${auction.tokenId}`}
                                  </h4>
                                  {auction.metadata?.description && (
                                    <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                                      {auction.metadata.description}
                                    </p>
                                  )}
                                  <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                      <span className="text-sm text-muted-foreground">Min Bid</span>
                                      <span className="font-semibold">{minBidG} G</span>
                                    </div>
                                    {auction.highestBid > 0n && (
                                      <div className="flex items-center justify-between">
                                        <span className="text-sm text-muted-foreground">Current Bid</span>
                                        <span className="font-semibold text-lumio-primary">
                                          {(Number(auction.highestBid) / 1e18).toFixed(4)} G
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-16">
                    <p className="text-muted-foreground mb-4">No active marketplace listings</p>
                    {isOwnProfile && (
                      <p className="text-sm text-muted-foreground">
                        List your NFTs on the marketplace to see them here
                      </p>
                    )}
                  </div>
                )}
              </TabsContent>

              {/* Activity tab unchanged */}
              <TabsContent value="activity" className="mt-6">
                {profileUser?.privacy_settings?.show_activity === false && !isOwnProfile ? (
                  <div className="text-center py-16">
                    <p className="text-muted-foreground">Activity hidden by user</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {activities.length > 0 ? (
                      activities.map((activity: any) => (
                        <div key={activity.id} className="flex items-center gap-4 p-4 bg-card rounded-lg border">
                          <div className="flex-1">
                            <p className="font-medium">{activity.activity_type}</p>
                            {activity.nft_name && <p className="text-sm text-muted-foreground">{activity.nft_name}</p>}
                            <p className="text-xs text-muted-foreground">
                              {new Date(activity.created_at).toLocaleDateString()}
                            </p>
                          </div>
                          {activity.price && (
                            <div className="text-right">
                              <p className="font-medium">
                                {activity.price} {activity.currency}
                              </p>
                            </div>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-16">
                        <p className="text-muted-foreground">No activity found</p>
                      </div>
                    )}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-background w-full">
      <Navbar />

      <SidebarProvider>
        <div className="flex w-full">
          <ProfileSidebar activeView={activeView} onViewChange={setActiveView} isOwnProfile={isOwnProfile} />

          <SidebarInset className="flex-1 w-full">
            <div className="sticky top-0 z-40 flex h-16 items-center gap-2 border-b bg-background px-4">
              <SidebarTrigger className="-ml-1" />
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold">
                  {activeView === "overview"
                    ? "Profile"
                    : activeView === "settings"
                      ? "Settings"
                      : activeView === "contracts"
                        ? "Contracts"
                        : activeView === "create"
                          ? "Create & Manage"
                          : activeView === "auction"
                            ? "Auction"
                            : "Profile"}
                </h2>
              </div>
            </div>
            <div className="w-full flex-1 p-4 sm:p-6 lg:p-8">{renderContent()}</div>
          </SidebarInset>
        </div>
      </SidebarProvider>

      <Footer />
    </div>
  );
}
