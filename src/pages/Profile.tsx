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
  const resolveTokenURIToMetadata = async (rawTokenURI: string | null | undefined, collectionAddress?: string, tokenId?: bigint | number | string) => {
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
          <div className="
