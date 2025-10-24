import { useParams, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useReadContract, usePublicClient } from 'wagmi';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  ArrowLeft, 
  Eye, 
  Heart, 
  Share2, 
  ShoppingCart,
  ExternalLink,
  Clock,
  TrendingUp,
  Activity as ActivityIcon
} from 'lucide-react';
import { useMarketplace } from '@/hooks/useMarketplace';
import { useWallet } from '@/hooks/useWallet';
import { useMarketplaceListing } from '@/hooks/useMarketplaceListings';
import { useToast } from '@/hooks/use-toast';
import { useLike } from '@/hooks/useLike';
import { useActivity } from '@/hooks/useActivity';
import { useNFTView } from '@/hooks/useNFTView';
import { LikeButton } from '@/components/ui/like-button';
import { formatEther } from 'viem';
import { supabase } from '@/integrations/supabase/client';

const NFT_COLLECTION_ABI = [
  {
    inputs: [{ name: "tokenId", type: "uint256" }],
    name: "tokenURI",
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "tokenId", type: "uint256" }],
    name: "ownerOf",
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

export default function NFTProfile() {
  const { collectionAddress, tokenId } = useParams<{ collectionAddress: string; tokenId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const publicClient = usePublicClient();
  const { isConnected, address } = useWallet();
  const { buyNFT, isPending } = useMarketplace();
  const { globalActivities } = useActivity();
  const { recordView, viewCount } = useNFTView(collectionAddress, tokenId);

  const [metadata, setMetadata] = useState<any>(null);
  const [owner, setOwner] = useState<string>('');
  const [nftId, setNftId] = useState<string>('');
  const [likeCount, setLikeCount] = useState(0);
  const [isLoadingNFT, setIsLoadingNFT] = useState(true);

  // Get listing/auction data
  const { listing, auction, isListed, isAuction } = useMarketplaceListing(
    collectionAddress as `0x${string}`,
    tokenId ? BigInt(tokenId) : undefined
  );

  // Fetch NFT metadata and record view
  useEffect(() => {
    if (!collectionAddress || !tokenId || !publicClient) return;

    let isMounted = true;

    const fetchNFTData = async () => {
      try {
        setIsLoadingNFT(true);
        
        // Get token URI
        const tokenURI = await publicClient.readContract({
          address: collectionAddress as `0x${string}`,
          abi: NFT_COLLECTION_ABI,
          functionName: 'tokenURI',
          args: [BigInt(tokenId)],
        } as any) as string;

        // Get owner
        const nftOwner = await publicClient.readContract({
          address: collectionAddress as `0x${string}`,
          abi: NFT_COLLECTION_ABI,
          functionName: 'ownerOf',
          args: [BigInt(tokenId)],
        } as any) as string;

        if (!isMounted) return;
        setOwner(nftOwner);

        // Get or create NFT in database
        const { data: nft, error: nftError } = await supabase
          .from('nfts')
          .select('id')
          .eq('contract_address', collectionAddress.toLowerCase())
          .eq('token_id', parseInt(tokenId))
          .maybeSingle();

        if (!nftError && nft && isMounted) {
          setNftId(nft.id);
          
          // Record view (only once per user)
          recordView.mutate({ nftId: nft.id });

          // Get like count
          const { count } = await supabase
            .from('nft_likes')
            .select('*', { count: 'exact', head: true })
            .eq('nft_id', nft.id);
          
          if (isMounted) {
            setLikeCount(count || 0);
          }
        }

        // Fetch metadata
        let httpUrl = tokenURI.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
        let response = await fetch(httpUrl);
        
        if (response.status === 404 && !httpUrl.endsWith('.json')) {
          response = await fetch(`${httpUrl}.json`);
        }

        if (response.ok && isMounted) {
          const meta = await response.json();
          // Convert IPFS image URLs
          if (meta.image?.startsWith('ipfs://')) {
            meta.image = meta.image.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
          }
          setMetadata(meta);
        }
      } catch (error) {
        console.error('Error fetching NFT data:', error);
        if (isMounted) {
          toast({
            title: 'Error',
            description: 'Failed to load NFT data',
            variant: 'destructive',
          });
        }
      } finally {
        if (isMounted) {
          setIsLoadingNFT(false);
        }
      }
    };

    fetchNFTData();

    return () => {
      isMounted = false;
    };
  }, [collectionAddress, tokenId, publicClient, toast]);

  // Update page metadata for social sharing
  useEffect(() => {
    if (metadata) {
      // Update page title
      document.title = `${metadata.name} - Lumio NFT Marketplace`;
      
      // Update meta tags for social sharing
      const updateMetaTag = (property: string, content: string) => {
        let tag = document.querySelector(`meta[property="${property}"]`) as HTMLMetaElement;
        if (!tag) {
          tag = document.createElement('meta');
          tag.setAttribute('property', property);
          document.head.appendChild(tag);
        }
        tag.content = content;
      };

      updateMetaTag('og:title', metadata.name);
      updateMetaTag('og:description', metadata.description || 'View this NFT on Lumio Marketplace');
      updateMetaTag('og:image', metadata.image);
      updateMetaTag('og:url', window.location.href);
      updateMetaTag('twitter:card', 'summary_large_image');
      updateMetaTag('twitter:title', metadata.name);
      updateMetaTag('twitter:description', metadata.description || 'View this NFT on Lumio Marketplace');
      updateMetaTag('twitter:image', metadata.image);
    }

    return () => {
      document.title = 'Lumio - The NFT Marketplace on Gravity Network';
    };
  }, [metadata]);

  const handleBuy = async () => {
    if (!listing || !collectionAddress) return;
    await buyNFT(collectionAddress as `0x${string}`, BigInt(tokenId!), listing.price);
  };


  const handleShare = async () => {
    const url = window.location.href;
    try {
      await navigator.share({
        title: metadata?.name || 'NFT',
        text: metadata?.description || 'Check out this NFT on Lumio',
        url,
      });
    } catch (error) {
      // Fallback to clipboard
      navigator.clipboard.writeText(url);
      toast({
        title: 'Link copied!',
        description: 'NFT link copied to clipboard',
      });
    }
  };

  const isOwner = address?.toLowerCase() === owner?.toLowerCase();
  const price = listing ? formatEther(listing.price) : auction ? formatEther(auction.minBid) : '0';

  // Get NFT-specific activities
  const nftActivities = globalActivities.filter(
    (activity) => 
      activity.collection_address?.toLowerCase() === collectionAddress?.toLowerCase() &&
      activity.token_id?.toString() === tokenId
  );

  if (isLoadingNFT || !metadata) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-12 h-12 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-muted-foreground">Loading NFT...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border bg-lumio-surface">
        <div className="container mx-auto px-4 py-4">
          <Button 
            variant="ghost" 
            onClick={() => navigate(-1)}
            className="mb-2"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left: Image */}
          <div className="space-y-4">
            <Card className="overflow-hidden bg-lumio-surface border-border">
              <CardContent className="p-0">
                <div className="relative aspect-square bg-gradient-to-br from-primary/20 to-primary/5">
                  <img
                    src={metadata.image}
                    alt={metadata.name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4">
              <Card className="bg-lumio-surface border-border">
                <CardContent className="p-4 text-center">
                  <Eye className="w-5 h-5 mx-auto mb-2 text-muted-foreground" />
                  <div className="text-2xl font-bold">{viewCount}</div>
                  <div className="text-xs text-muted-foreground">Views</div>
                </CardContent>
              </Card>
              <Card className="bg-lumio-surface border-border">
                <CardContent className="p-4 text-center">
                  <Heart className="w-5 h-5 mx-auto mb-2 text-muted-foreground" />
                  <div className="text-2xl font-bold">{likeCount}</div>
                  <div className="text-xs text-muted-foreground">Likes</div>
                </CardContent>
              </Card>
              <Card className="bg-lumio-surface border-border">
                <CardContent className="p-4 text-center">
                  <TrendingUp className="w-5 h-5 mx-auto mb-2 text-muted-foreground" />
                  <div className="text-2xl font-bold">{nftActivities.length}</div>
                  <div className="text-xs text-muted-foreground">Activities</div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Right: Details */}
          <div className="space-y-6">
            {/* Title & Actions */}
            <div>
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h1 className="text-4xl font-bold mb-2">{metadata.name}</h1>
                  <p className="text-muted-foreground">{metadata.description}</p>
                </div>
                <div className="flex gap-2">
                  {nftId && <LikeButton nftId={nftId} variant="outline" size="default" />}
                  <Button variant="outline" size="icon" onClick={handleShare}>
                    <Share2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {/* Collection Badge */}
              <Badge variant="secondary" className="mb-4">
                {collectionAddress?.slice(0, 6)}...{collectionAddress?.slice(-4)}
              </Badge>
            </div>

            <Separator />

            {/* Owner & Price */}
            <div className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Owner</p>
                <p className="font-mono text-sm">
                  {owner?.slice(0, 10)}...{owner?.slice(-8)}
                </p>
              </div>

              {(isListed || isAuction) && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">
                    {isAuction ? 'Minimum Bid' : 'Price'}
                  </p>
                  <p className="text-4xl font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                    {price} G
                  </p>
                </div>
              )}

              {/* Buy Button */}
              {isListed && isConnected && !isOwner && (
                <Button 
                  onClick={handleBuy} 
                  disabled={isPending}
                  size="lg"
                  className="w-full"
                >
                  <ShoppingCart className="w-5 h-5 mr-2" />
                  {isPending ? 'Buying...' : `Buy for ${price} G`}
                </Button>
              )}

              {isOwner && (
                <div className="p-4 bg-primary/10 border border-primary/20 rounded-lg text-center">
                  <p className="text-sm font-medium">You own this NFT</p>
                </div>
              )}

              {!isConnected && isListed && (
                <Button disabled size="lg" className="w-full">
                  Connect Wallet to Buy
                </Button>
              )}
            </div>

            <Separator />

            {/* Tabs */}
            <Tabs defaultValue="attributes" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="attributes">Attributes</TabsTrigger>
                <TabsTrigger value="details">Details</TabsTrigger>
                <TabsTrigger value="activity">Activity</TabsTrigger>
              </TabsList>

              <TabsContent value="attributes" className="space-y-2 mt-4">
                {metadata.attributes && metadata.attributes.length > 0 ? (
                  <div className="grid grid-cols-2 gap-3">
                    {metadata.attributes.map((attr: any, idx: number) => (
                      <Card key={idx} className="bg-lumio-surface border-border">
                        <CardContent className="p-3">
                          <p className="text-xs text-muted-foreground mb-1">{attr.trait_type}</p>
                          <p className="font-semibold">{attr.value}</p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No attributes</p>
                )}
              </TabsContent>

              <TabsContent value="details" className="space-y-3 mt-4">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Contract</span>
                    <a 
                      href={`https://explorer.gravity.xyz/address/${collectionAddress}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-mono hover:text-primary flex items-center gap-1"
                    >
                      {collectionAddress?.slice(0, 6)}...{collectionAddress?.slice(-4)}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Token ID</span>
                    <span className="text-sm font-mono">{tokenId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Token Standard</span>
                    <span className="text-sm">ERC-721</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Blockchain</span>
                    <span className="text-sm">Gravity Alpha Mainnet</span>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="activity" className="mt-4">
                <div className="space-y-3">
                  {nftActivities.length > 0 ? (
                    nftActivities.slice(0, 10).map((activity) => (
                      <Card key={activity.id} className="bg-lumio-surface border-border">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <ActivityIcon className="w-4 h-4 text-muted-foreground" />
                              <div>
                                <p className="font-medium capitalize">{activity.activity_type}</p>
                                <p className="text-xs text-muted-foreground">
                                  {new Date(activity.created_at!).toLocaleString()}
                                </p>
                              </div>
                            </div>
                            {activity.price && (
                              <p className="font-semibold">{activity.price} G</p>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      No activity yet
                    </p>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  );
}
