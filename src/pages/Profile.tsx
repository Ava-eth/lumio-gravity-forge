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
import { NFTCard } from '@/components/ui/nft-card';
import { ProfileNFTCard } from '@/components/ui/profile-nft-card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Edit, Plus, Globe, MessageCircle, Twitter, Instagram, DollarSign } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function Profile() {
  const { address } = useParams();
  const { user: currentUser, address: currentAddress, refreshUser } = useWallet();
  const { toast } = useToast();
  const [profileUser, setProfileUser] = useState<any>(null);
  const [nfts, setNfts] = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditOpen, setIsEditOpen] = useState(false);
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

  const handleUpdateProfile = async () => {
    if (!profileUser) return;

    try {
      const { error } = await supabase
        .from('users')
        .update(editForm)
        .eq('id', profileUser.id);

      if (error) {
        console.error('Error updating profile:', error);
        toast({
          title: "Error",
          description: "Failed to update profile",
          variant: "destructive",
        });
      } else {
        setProfileUser({ ...profileUser, ...editForm });
        setIsEditOpen(false);
        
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
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8">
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
        <div className="container mx-auto px-4 py-8">
          <div className="text-center py-16">
            <h2 className="text-2xl font-bold mb-4">Profile not found</h2>
            <p className="text-muted-foreground mb-8">This user doesn't exist or hasn't connected their wallet yet.</p>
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
        <div className="container mx-auto px-4 py-8">
          <div className="text-center py-16">
            <h2 className="text-2xl font-bold mb-4">Connect Wallet Required</h2>
            <p className="text-muted-foreground mb-8">Please connect your wallet to view your profile.</p>
            <Button onClick={() => window.location.href = '/'}>Go Home</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <main className="container mx-auto px-4 py-8">
        {/* Profile Header */}
        <div className="relative mb-8">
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
          <div className="flex flex-col md:flex-row items-start md:items-end gap-6 -mt-16 relative z-10">
            <div className="w-32 h-32 bg-lumio-surface border-4 border-background rounded-full overflow-hidden">
              {profileUser.avatar_url ? (
                <img 
                  src={profileUser.avatar_url} 
                  alt="Profile avatar" 
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-lumio-primary to-lumio-secondary flex items-center justify-center text-2xl font-bold text-white">
                  {profileUser.display_name?.[0] || 'U'}
                </div>
              )}
            </div>
            
            <div className="flex-1">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-bold mb-2">
                    {profileUser.display_name || `User_${profileUser.wallet_address?.substring(0, 8)}`}
                  </h1>
                  <p className="text-muted-foreground mb-2">
                    {profileUser.wallet_address?.substring(0, 8)}...{profileUser.wallet_address?.substring(-6)}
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
                
                {isOwnProfile && (
                  <div className="flex gap-3">
                    <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                      <DialogTrigger asChild>
                        <Button variant="outline">
                          <Edit className="w-4 h-4 mr-2" />
                          Edit Profile
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-md">
                        <DialogHeader>
                          <DialogTitle>Edit Profile</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div>
                            <label className="text-sm font-medium mb-2 block">Display Name</label>
                            <Input
                              value={editForm.display_name}
                              onChange={(e) => setEditForm({...editForm, display_name: e.target.value})}
                              placeholder="Your display name"
                            />
                          </div>
                          <div>
                            <label className="text-sm font-medium mb-2 block">Bio</label>
                            <Textarea
                              value={editForm.bio}
                              onChange={(e) => setEditForm({...editForm, bio: e.target.value})}
                              placeholder="Tell us about yourself"
                              rows={3}
                            />
                          </div>
                          <div>
                            <label className="text-sm font-medium mb-2 block">Avatar Image URL</label>
                            <Input
                              value={editForm.avatar_url}
                              onChange={(e) => setEditForm({...editForm, avatar_url: e.target.value})}
                              placeholder="https://example.com/avatar.jpg"
                              type="url"
                            />
                          </div>
                          <div>
                            <label className="text-sm font-medium mb-2 block">Banner Image URL</label>
                            <Input
                              value={editForm.banner_url}
                              onChange={(e) => setEditForm({...editForm, banner_url: e.target.value})}
                              placeholder="https://example.com/banner.jpg"
                              type="url"
                            />
                          </div>
                          <div>
                            <label className="text-sm font-medium mb-2 block">Website</label>
                            <Input
                              value={editForm.website_url}
                              onChange={(e) => setEditForm({...editForm, website_url: e.target.value})}
                              placeholder="https://yourwebsite.com"
                              type="url"
                            />
                          </div>
                          <div>
                            <label className="text-sm font-medium mb-2 block">Twitter</label>
                            <Input
                              value={editForm.twitter_url}
                              onChange={(e) => setEditForm({...editForm, twitter_url: e.target.value})}
                              placeholder="https://twitter.com/username"
                              type="url"
                            />
                          </div>
                          <div>
                            <label className="text-sm font-medium mb-2 block">Instagram</label>
                            <Input
                              value={editForm.instagram_url}
                              onChange={(e) => setEditForm({...editForm, instagram_url: e.target.value})}
                              placeholder="https://instagram.com/username"
                              type="url"
                            />
                          </div>
                          <Button onClick={handleUpdateProfile} className="w-full">
                            Save Changes
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                    
                    <Button asChild>
                      <a href="/create">
                        <Plus className="w-4 h-4 mr-2" />
                        Create
                      </a>
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 md:grid-cols-5 gap-4 mb-8">
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-lumio-primary">{nfts.length}</div>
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
              <div className="text-2xl font-bold text-lumio-primary">{nfts.filter(nft => nft.is_listed).length}</div>
              <div className="text-sm text-muted-foreground">Listed</div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="nfts" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="nfts">NFTs ({nfts.length})</TabsTrigger>
            <TabsTrigger value="collections">Collections ({collections.length})</TabsTrigger>
            <TabsTrigger value="listed">Listed ({nfts.filter(nft => nft.is_listed).length})</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
          </TabsList>
          
          <TabsContent value="nfts" className="mt-6">
            {nfts.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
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
                  <Button asChild>
                    <a href="/create">Create your first NFT</a>
                  </Button>
                )}
              </div>
            )}
          </TabsContent>
          
          <TabsContent value="collections" className="mt-6">
            {collections.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
                      <h3 className="font-semibold text-lg mb-2">{collection.name}</h3>
                      <p className="text-muted-foreground text-sm mb-3 line-clamp-2">{collection.description}</p>
                      <div className="flex justify-between items-center">
                        <Badge variant="secondary">{collection.category}</Badge>
                        <span className="text-sm text-muted-foreground">{collection.total_supply} items</span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-16">
                <p className="text-muted-foreground mb-4">No collections found</p>
                {isOwnProfile && profileUser?.is_verified_creator && (
                  <Button asChild>
                    <a href="/create">Create your first collection</a>
                  </Button>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="listed" className="mt-6">
            {nfts.filter(nft => nft.is_listed).length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {nfts.filter(nft => nft.is_listed).map((nft) => (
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
                <p className="text-muted-foreground mb-4">No listed items</p>
                {isOwnProfile && !profileUser?.is_verified_creator && (
                  <div className="mt-4 p-4 border rounded-lg max-w-md mx-auto">
                    <DollarSign className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground mb-2">
                      You need to be a verified creator to sell items
                    </p>
                    <Button variant="outline" size="sm">
                      Get Verified
                    </Button>
                  </div>
                )}
                {isOwnProfile && profileUser?.is_verified_creator && nfts.length > 0 && (
                  <p className="text-sm text-muted-foreground">
                    You can list your NFTs for sale from the NFTs tab
                  </p>
                )}
              </div>
            )}
          </TabsContent>
          
          <TabsContent value="activity" className="mt-6">
            <div className="text-center py-16">
              <p className="text-muted-foreground">Activity tracking coming soon</p>
            </div>
          </TabsContent>
        </Tabs>
      </main>
      
      <Footer />
    </div>
  );
}