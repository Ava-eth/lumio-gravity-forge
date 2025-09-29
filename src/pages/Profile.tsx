import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useWallet } from '@/hooks/useWallet';
import { supabase } from '@/integrations/supabase/client';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ProfileNFTCard } from '@/components/ui/profile-nft-card';
import { ActivityFeed } from '@/components/ui/activity-feed';
import { SidebarProvider, SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import { ProfileSidebar } from '@/components/profile/ProfileSidebar';
import { ProfileSettings } from '@/components/profile/ProfileSettings';
import { LiveMintInterface } from '@/components/profile/LiveMintInterface';
import { AuctionInterface } from '@/components/profile/AuctionInterface';
import { NFTMintingInterface } from '@/components/nft/NFTMintingInterface';
import { DeployedContracts } from '@/components/profile/DeployedContracts';
import { Edit, Plus, Globe, MessageCircle, Twitter, Instagram, DollarSign } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useActivity } from '@/hooks/useActivity';
import { useUserStats } from '@/hooks/useUserStats';
import { FollowersModal } from '@/components/profile/FollowersModal';
import { useFollow } from '@/hooks/useFollow';

export default function Profile() {
  const { address } = useParams();
  const { user: currentUser, address: currentAddress, refreshUser } = useWallet();
  const { toast } = useToast();
  const { activities, isLoading: isLoadingActivity } = useActivity();
  const [profileUser, setProfileUser] = useState<any>(null);
  const [nfts, setNfts] = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState('overview');
  const [editForm, setEditForm] = useState({
    display_name: '',
    bio: '',
    avatar_url: '',
    banner_url: '',
    website_url: '',
    twitter_url: '',
    instagram_url: '',
  });

  const isOwnProfile = !address || address === currentAddress;
  const targetAddress = address || currentAddress;
  const { data: userStats } = useUserStats(targetAddress || '');
  const { following } = useFollow();

  useEffect(() => {
    if (targetAddress && targetAddress !== 'undefined') {
      fetchProfileData();
    }
  }, [targetAddress]);

  const fetchProfileData = async () => {
    if (!targetAddress || targetAddress === 'undefined') {
      setLoading(false);
      return;
    }
    
    try {
      setLoading(true);
      
      // Fetch user profile
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('wallet_address', targetAddress)
        .single();

      if (userError && userError.code !== 'PGRST116') {
        console.error('Error fetching user:', userError);
        return;
      }

      setProfileUser(userData);
      if (userData) {
        setEditForm({
          display_name: userData.display_name || '',
          bio: userData.bio || '',
          avatar_url: userData.avatar_url || '',
          banner_url: (userData as any).banner_url || '',
          website_url: userData.website_url || '',
          twitter_url: userData.twitter_url || '',
          instagram_url: userData.instagram_url || '',
        });
      }

      // Fetch user's NFTs
      const { data: nftData, error: nftError } = await supabase
        .from('nfts')
        .select('*')
        .eq('owner_id', userData?.id)
        .order('created_at', { ascending: false });

      if (nftError) {
        console.error('Error fetching NFTs:', nftError);
      } else {
        setNfts(nftData || []);
      }

      // Fetch user's collections
      const { data: collectionData, error: collectionError } = await supabase
        .from('collections')
        .select('*')
        .eq('creator_id', userData?.id)
        .order('created_at', { ascending: false });

      if (collectionError) {
        console.error('Error fetching collections:', collectionError);
      } else {
        setCollections(collectionData || []);
      }
    } catch (error) {
      console.error('Error fetching profile data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (data: any) => {
    if (!profileUser) return;

    try {
      const { error } = await supabase
        .from('users')
        .update(data)
        .eq('id', profileUser.id);

      if (error) {
        console.error('Error updating profile:', error);
        toast({
          title: "Error",
          description: "Failed to update profile",
          variant: "destructive",
        });
      } else {
        setProfileUser({ ...profileUser, ...data });
        setEditForm({ ...editForm, ...data });
        
        // Refresh user data in wallet context to update navbar
        if (isOwnProfile && refreshUser) {
          await refreshUser();
        }
        
        toast({
          title: "Success",
          description: "Profile updated successfully",
        });
      }
    } catch (error) {
      console.error('Error updating profile:', error);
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

  if (!profileUser && targetAddress && targetAddress !== 'undefined') {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center py-16">
            <h2 className="text-xl sm:text-2xl font-bold mb-4">Profile not found</h2>
            <p className="text-sm sm:text-base text-muted-foreground mb-8 px-4">This user doesn't exist or hasn't connected their wallet yet.</p>
            <Button onClick={() => window.history.back()}>Go Back</Button>
          </div>
        </div>
      </div>
    );
  }

  if (!targetAddress || targetAddress === 'undefined') {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center py-16">
            <h2 className="text-xl sm:text-2xl font-bold mb-4">Connect Wallet Required</h2>
            <p className="text-sm sm:text-base text-muted-foreground mb-8 px-4">Please connect your wallet to view your profile.</p>
            <Button onClick={() => window.location.href = '/'}>Go Home</Button>
          </div>
        </div>
      </div>
    );
  }

  const renderContent = () => {
    switch (activeView) {
      case 'contracts':
        return <DeployedContracts walletAddress={targetAddress} />;
      case 'settings':
        return <ProfileSettings profileUser={profileUser} onUpdateProfile={handleUpdateProfile} />;
      case 'create':
        return <NFTMintingInterface />;
      case 'live-mint':
        return <LiveMintInterface />;
      case 'auction':
        return <AuctionInterface />;
      default:
        return (
          <div className="space-y-8">
            {/* Profile Header */}
            <div className="relative">
              {/* Banner */}
              <div className="h-48 md:h-64 bg-gradient-to-r from-lumio-primary to-lumio-secondary rounded-lg mb-6 relative overflow-hidden">
                {(profileUser as any).banner_url ? (
                  <img 
                    src={(profileUser as any).banner_url} 
                    alt="Profile banner" 
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-r from-lumio-primary to-lumio-secondary" />
                )}
              </div>
              
              {/* Profile Info */}
              <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4 sm:gap-6 -mt-16 relative z-10 px-4 sm:px-0">
                <div className="w-24 h-24 sm:w-32 sm:h-32 bg-lumio-surface border-4 border-background rounded-full overflow-hidden">
                  {profileUser.avatar_url ? (
                    <img 
                      src={profileUser.avatar_url} 
                      alt="Profile avatar" 
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-lumio-primary to-lumio-secondary flex items-center justify-center text-lg sm:text-2xl font-bold text-white">
                      {profileUser.display_name?.[0] || 'U'}
                    </div>
                  )}
                </div>
                
                <div className="flex-1 w-full">
                  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold">
                          {profileUser.display_name || `User_${profileUser.wallet_address?.substring(0, 8)}`}
                        </h1>
                        {profileUser.is_verified_creator && (
                          <img 
                            src="/src/assets/verified.png" 
                            alt="Verified Creator" 
                            className="h-5 w-5 sm:h-6 sm:w-6"
                          />
                        )}
                      </div>
                      <p className="text-muted-foreground mb-2">
                        {profileUser.wallet_address?.substring(0, 0)} {profileUser.wallet_address?.substring(-6)}
                      </p>
                      {profileUser.bio && (
                        <p className="text-foreground max-w-2xl">{profileUser.bio}</p>
                      )}
                      
                      {/* Social Links */}
                      <div className="flex gap-3 mt-4">
                        {profileUser.website_url && (
                          <Button variant="ghost" size="sm" asChild>
                            <a href={profileUser.website_url} target="_blank" rel="noopener noreferrer">
                              <Globe className="w-4 h-4" />
                            </a>
                          </Button>
                        )}
                        {profileUser.twitter_url && (
                          <Button variant="ghost" size="sm" asChild>
                            <a href={profileUser.twitter_url} target="_blank" rel="noopener noreferrer">
                              <Twitter className="w-4 h-4" />
                            </a>
                          </Button>
                        )}
                        {profileUser.instagram_url && (
                          <Button variant="ghost" size="sm" asChild>
                            <a href={profileUser.instagram_url} target="_blank" rel="noopener noreferrer">
                              <Instagram className="w-4 h-4" />
                            </a>
                          </Button>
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
                  <div className="text-2xl font-bold text-lumio-primary">{userStats?.totalNFTs || nfts.length}</div>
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
                  <div className="text-2xl font-bold text-lumio-primary">{userStats?.totalSales || nfts.filter(nft => nft.is_listed).length}</div>
                  <div className="text-sm text-muted-foreground">Sales</div>
                </CardContent>
              </Card>
              <FollowersModal userAddress={targetAddress || ''}>
                <Card className="cursor-pointer hover:shadow-md transition-shadow">
                  <CardContent className="p-4 text-center">
                    <div className="text-2xl font-bold text-lumio-primary">{userStats?.followers || 0}</div>
                    <div className="text-sm text-muted-foreground">Followers</div>
                  </CardContent>
                </Card>
              </FollowersModal>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold text-lumio-primary">{userStats?.totalVolume?.toFixed(1) || '0'}G</div>
                  <div className="text-sm text-muted-foreground">Volume</div>
                </CardContent>
              </Card>
            </div>

            {/* Tabs */}
            <Tabs defaultValue="nfts" className="w-full">
              <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4">
                <TabsTrigger value="nfts" className="text-xs sm:text-sm">NFTs ({nfts.length})</TabsTrigger>
                <TabsTrigger value="collections" className="text-xs sm:text-sm">Collections ({collections.length})</TabsTrigger>
                <TabsTrigger value="listed" className="text-xs sm:text-sm">Listed ({nfts.filter(nft => nft.is_listed).length})</TabsTrigger>
                <TabsTrigger value="activity" className="text-xs sm:text-sm">Activity</TabsTrigger>
              </TabsList>
              
              <TabsContent value="nfts" className="mt-6">
                {nfts.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
                    {nfts.map((nft) => (
                      <ProfileNFTCard
                        key={nft.id}
                        nft={nft}
                        showActions={isOwnProfile}
                        canSell={profileUser?.is_verified_creator || false}
                        onUpdate={fetchProfileData}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-16">
                    <p className="text-muted-foreground mb-4">No NFTs found</p>
                    {isOwnProfile && (
                      <Button onClick={() => setActiveView('create')}>Create your first NFT</Button>
                    )}
                  </div>
                )}
              </TabsContent>
              
              <TabsContent value="collections" className="mt-6">
                {collections.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                    {collections.map((collection) => (
                      <Card key={collection.id} className="overflow-hidden bg-lumio-surface border-border">
                        <div className="aspect-video bg-gradient-to-br from-lumio-primary to-lumio-secondary relative">
                          {collection.featured_image && (
                            <img 
                              src={collection.featured_image} 
                              alt={collection.name}
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>
                        <CardContent className="p-4">
                          <h3 className="font-semibold mb-2">{collection.name}</h3>
                          <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                            {collection.description || 'No description available'}
                          </p>
                          <div className="flex items-center justify-between">
                            <Badge variant={collection.is_live_minting ? "default" : "secondary"}>
                              {collection.is_live_minting ? "Live" : "Draft"}
                            </Badge>
                            <span className="text-sm text-muted-foreground">
                              {collection.category || 'Uncategorized'}
                            </span>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-16">
                    <p className="text-muted-foreground mb-4">No collections found</p>
                    {isOwnProfile && (
                      <Button onClick={() => setActiveView('create')}>Create your first collection</Button>
                    )}
                  </div>
                )}
              </TabsContent>
              
              <TabsContent value="listed" className="mt-6">
                <div className="text-center py-16">
                  <p className="text-muted-foreground">Listed NFTs will appear here</p>
                </div>
              </TabsContent>
              
              <TabsContent value="activity" className="mt-6">
                <ActivityFeed 
                  activities={activities} 
                  isLoading={isLoadingActivity}
                />
              </TabsContent>
            </Tabs>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <SidebarProvider defaultOpen={true}>
        <div className="flex min-h-screen w-full">
          <ProfileSidebar 
            activeView={activeView} 
            onViewChange={setActiveView} 
            isOwnProfile={isOwnProfile}
          />
          
          <SidebarInset>
            <header className="flex h-16 shrink-0 items-center gap-2 border-b px-4">
              <SidebarTrigger className="-ml-1" />
            </header>
            
            <main className="flex-1 p-6">
              {renderContent()}
            </main>
          </SidebarInset>
        </div>
      </SidebarProvider>
      
      
    </div>
  );
}