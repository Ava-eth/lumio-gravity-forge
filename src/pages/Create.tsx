import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '@/hooks/useWallet';
import { supabase } from '@/integrations/supabase/client';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Upload, Image as ImageIcon, Plus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function Create() {
  const { user, isConnected } = useWallet();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [activeTab, setActiveTab] = useState('nft');
  const [loading, setLoading] = useState(false);
  
  // NFT Form State
  const [nftForm, setNftForm] = useState({
    name: '',
    description: '',
    image: null as File | null,
    price: '',
    currency: 'G',
    category: '',
    attributes: [{ trait_type: '', value: '' }],
  });

  // Collection Form State
  const [collectionForm, setCollectionForm] = useState({
    name: '',
    description: '',
    category: '',
    banner_image: null as File | null,
    featured_image: null as File | null,
    website_url: '',
    discord_url: '',
    twitter_url: '',
    instagram_url: '',
  });

  if (!isConnected || !user) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-16">
          <div className="text-center max-w-md mx-auto">
            <h1 className="text-3xl font-bold mb-4">Connect Your Wallet</h1>
            <p className="text-muted-foreground mb-8">
              You need to connect your wallet to create NFTs and collections.
            </p>
            <Button onClick={() => navigate('/')}>Go Home</Button>
          </div>
        </div>
      </div>
    );
  }

  const handleImageUpload = (file: File, type: 'nft' | 'collection_banner' | 'collection_featured') => {
    if (type === 'nft') {
      setNftForm({ ...nftForm, image: file });
    } else if (type === 'collection_banner') {
      setCollectionForm({ ...collectionForm, banner_image: file });
    } else if (type === 'collection_featured') {
      setCollectionForm({ ...collectionForm, featured_image: file });
    }
  };

  const uploadImage = async (file: File): Promise<string> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random().toString(36).substring(2)}.${fileExt}`;
    const filePath = `uploads/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('images')
      .upload(filePath, file);

    if (uploadError) {
      throw uploadError;
    }

    const { data } = supabase.storage
      .from('images')
      .getPublicUrl(filePath);

    return data.publicUrl;
  };

  const handleCreateNFT = async () => {
    if (!nftForm.name || !nftForm.image || !user) return;

    setLoading(true);
    try {
      // Upload image
      const imageUrl = await uploadImage(nftForm.image);

      // Create NFT
      const { error } = await supabase
        .from('nfts')
        .insert([
          {
            creator_id: user.id,
            owner_id: user.id,
            name: nftForm.name,
            description: nftForm.description,
            image_url: imageUrl,
            price: nftForm.price ? parseFloat(nftForm.price) : null,
            currency: nftForm.currency,
            attributes: nftForm.attributes.filter(attr => attr.trait_type && attr.value),
            is_listed: !!nftForm.price,
          }
        ]);

      if (error) {
        throw error;
      }

      toast({
        title: "Success!",
        description: "Your NFT has been created successfully.",
      });

      navigate(`/profile/${user.wallet_address}`);
    } catch (error) {
      console.error('Error creating NFT:', error);
      toast({
        title: "Error",
        description: "Failed to create NFT. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCollection = async () => {
    if (!collectionForm.name || !user) return;

    setLoading(true);
    try {
      let bannerUrl = '';
      let featuredUrl = '';

      // Upload images if provided
      if (collectionForm.banner_image) {
        bannerUrl = await uploadImage(collectionForm.banner_image);
      }
      if (collectionForm.featured_image) {
        featuredUrl = await uploadImage(collectionForm.featured_image);
      }

      // Create Collection
      const { error } = await supabase
        .from('collections')
        .insert([
          {
            creator_id: user.id,
            name: collectionForm.name,
            description: collectionForm.description,
            category: collectionForm.category,
            banner_image: bannerUrl,
            featured_image: featuredUrl,
            website_url: collectionForm.website_url,
            discord_url: collectionForm.discord_url,
            twitter_url: collectionForm.twitter_url,
            instagram_url: collectionForm.instagram_url,
          }
        ]);

      if (error) {
        throw error;
      }

      toast({
        title: "Success!",
        description: "Your collection has been created successfully.",
      });

      navigate(`/profile/${user.wallet_address}`);
    } catch (error) {
      console.error('Error creating collection:', error);
      toast({
        title: "Error",
        description: "Failed to create collection. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const addAttribute = () => {
    setNftForm({
      ...nftForm,
      attributes: [...nftForm.attributes, { trait_type: '', value: '' }]
    });
  };

  const updateAttribute = (index: number, field: 'trait_type' | 'value', value: string) => {
    const newAttributes = [...nftForm.attributes];
    newAttributes[index][field] = value;
    setNftForm({ ...nftForm, attributes: newAttributes });
  };

  const removeAttribute = (index: number) => {
    const newAttributes = nftForm.attributes.filter((_, i) => i !== index);
    setNftForm({ ...nftForm, attributes: newAttributes });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent mb-4">
              Create Your Art
            </h1>
            <p className="text-muted-foreground">
              Mint your digital artwork as NFTs or create collections to organize your creations.
            </p>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-8">
              <TabsTrigger value="nft">Create NFT</TabsTrigger>
              <TabsTrigger value="collection">Create Collection</TabsTrigger>
            </TabsList>

            <TabsContent value="nft">
              <Card>
                <CardHeader>
                  <CardTitle>Create New NFT</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid md:grid-cols-2 gap-8">
                    {/* Image Upload */}
                    <div>
                      <Label className="text-base font-semibold mb-4 block">Upload Artwork *</Label>
                      <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
                        {nftForm.image ? (
                          <div className="space-y-4">
                            <img
                              src={URL.createObjectURL(nftForm.image)}
                              alt="Preview"
                              className="mx-auto max-h-64 rounded-lg"
                            />
                            <Button
                              variant="outline"
                              onClick={() => setNftForm({ ...nftForm, image: null })}
                            >
                              Change Image
                            </Button>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            <ImageIcon className="mx-auto h-12 w-12 text-muted-foreground" />
                            <div>
                              <p className="text-sm text-muted-foreground mb-2">
                                JPG, PNG, GIF, SVG, MP4. Max 100MB.
                              </p>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) handleImageUpload(file, 'nft');
                                }}
                                className="hidden"
                                id="nft-image"
                              />
                              <Button asChild variant="outline">
                                <label htmlFor="nft-image" className="cursor-pointer">
                                  <Upload className="w-4 h-4 mr-2" />
                                  Choose File
                                </label>
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Form Fields */}
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="nft-name">Name *</Label>
                        <Input
                          id="nft-name"
                          placeholder="Enter NFT name"
                          value={nftForm.name}
                          onChange={(e) => setNftForm({ ...nftForm, name: e.target.value })}
                        />
                      </div>

                      <div>
                        <Label htmlFor="nft-description">Description</Label>
                        <Textarea
                          id="nft-description"
                          placeholder="Tell us about your NFT"
                          rows={4}
                          value={nftForm.description}
                          onChange={(e) => setNftForm({ ...nftForm, description: e.target.value })}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="nft-price">Price (Optional)</Label>
                          <Input
                            id="nft-price"
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            value={nftForm.price}
                            onChange={(e) => setNftForm({ ...nftForm, price: e.target.value })}
                          />
                        </div>
                        <div>
                          <Label htmlFor="nft-currency">Currency</Label>
                          <Select
                            value={nftForm.currency}
                            onValueChange={(value) => setNftForm({ ...nftForm, currency: value })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="G">G</SelectItem>
                              <SelectItem value="ETH">ETH</SelectItem>
                              <SelectItem value="USDC">USDC</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div>
                        <Label htmlFor="nft-category">Category</Label>
                        <Select
                          value={nftForm.category}
                          onValueChange={(value) => setNftForm({ ...nftForm, category: value })}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select category" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="digital-art">Digital Art</SelectItem>
                            <SelectItem value="photography">Photography</SelectItem>
                            <SelectItem value="3d-art">3D Art</SelectItem>
                            <SelectItem value="abstract">Abstract</SelectItem>
                            <SelectItem value="gaming">Gaming</SelectItem>
                            <SelectItem value="music">Music</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  {/* Attributes */}
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <Label className="text-base font-semibold">Attributes (Optional)</Label>
                      <Button variant="outline" size="sm" onClick={addAttribute}>
                        <Plus className="w-4 h-4 mr-1" />
                        Add Attribute
                      </Button>
                    </div>
                    <div className="space-y-3">
                      {nftForm.attributes.map((attr, index) => (
                        <div key={index} className="flex gap-3 items-center">
                          <Input
                            placeholder="Trait type (e.g., Color)"
                            value={attr.trait_type}
                            onChange={(e) => updateAttribute(index, 'trait_type', e.target.value)}
                          />
                          <Input
                            placeholder="Value (e.g., Blue)"
                            value={attr.value}
                            onChange={(e) => updateAttribute(index, 'value', e.target.value)}
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeAttribute(index)}
                            disabled={nftForm.attributes.length === 1}
                          >
                            Remove
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Button
                    onClick={handleCreateNFT}
                    disabled={!nftForm.name || !nftForm.image || loading}
                    className="w-full"
                    size="lg"
                  >
                    {loading ? 'Creating...' : 'Create NFT'}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="collection">
              <Card>
                <CardHeader>
                  <CardTitle>Create New Collection</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid md:grid-cols-2 gap-8">
                    {/* Image Uploads */}
                    <div className="space-y-6">
                      <div>
                        <Label className="text-base font-semibold mb-4 block">Banner Image</Label>
                        <div className="border-2 border-dashed border-border rounded-lg p-6 text-center">
                          {collectionForm.banner_image ? (
                            <div className="space-y-4">
                              <img
                                src={URL.createObjectURL(collectionForm.banner_image)}
                                alt="Banner preview"
                                className="mx-auto max-h-32 w-full object-cover rounded-lg"
                              />
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setCollectionForm({ ...collectionForm, banner_image: null })}
                              >
                                Change Banner
                              </Button>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              <ImageIcon className="mx-auto h-8 w-8 text-muted-foreground" />
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) handleImageUpload(file, 'collection_banner');
                                }}
                                className="hidden"
                                id="collection-banner"
                              />
                              <Button asChild variant="outline" size="sm">
                                <label htmlFor="collection-banner" className="cursor-pointer">
                                  Upload Banner
                                </label>
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div>
                        <Label className="text-base font-semibold mb-4 block">Featured Image</Label>
                        <div className="border-2 border-dashed border-border rounded-lg p-6 text-center">
                          {collectionForm.featured_image ? (
                            <div className="space-y-4">
                              <img
                                src={URL.createObjectURL(collectionForm.featured_image)}
                                alt="Featured preview"
                                className="mx-auto max-h-32 w-full object-cover rounded-lg"
                              />
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setCollectionForm({ ...collectionForm, featured_image: null })}
                              >
                                Change Featured
                              </Button>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              <ImageIcon className="mx-auto h-8 w-8 text-muted-foreground" />
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) handleImageUpload(file, 'collection_featured');
                                }}
                                className="hidden"
                                id="collection-featured"
                              />
                              <Button asChild variant="outline" size="sm">
                                <label htmlFor="collection-featured" className="cursor-pointer">
                                  Upload Featured
                                </label>
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Form Fields */}
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="collection-name">Collection Name *</Label>
                        <Input
                          id="collection-name"
                          placeholder="Enter collection name"
                          value={collectionForm.name}
                          onChange={(e) => setCollectionForm({ ...collectionForm, name: e.target.value })}
                        />
                      </div>

                      <div>
                        <Label htmlFor="collection-description">Description</Label>
                        <Textarea
                          id="collection-description"
                          placeholder="Describe your collection"
                          rows={4}
                          value={collectionForm.description}
                          onChange={(e) => setCollectionForm({ ...collectionForm, description: e.target.value })}
                        />
                      </div>

                      <div>
                        <Label htmlFor="collection-category">Category</Label>
                        <Select
                          value={collectionForm.category}
                          onValueChange={(value) => setCollectionForm({ ...collectionForm, category: value })}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select category" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="digital-art">Digital Art</SelectItem>
                            <SelectItem value="photography">Photography</SelectItem>
                            <SelectItem value="3d-art">3D Art</SelectItem>
                            <SelectItem value="abstract">Abstract</SelectItem>
                            <SelectItem value="gaming">Gaming</SelectItem>
                            <SelectItem value="music">Music</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div>
                        <Label htmlFor="collection-website">Website URL</Label>
                        <Input
                          id="collection-website"
                          placeholder="https://yourwebsite.com"
                          value={collectionForm.website_url}
                          onChange={(e) => setCollectionForm({ ...collectionForm, website_url: e.target.value })}
                        />
                      </div>

                      <div>
                        <Label htmlFor="collection-discord">Discord URL</Label>
                        <Input
                          id="collection-discord"
                          placeholder="https://discord.gg/yourserver"
                          value={collectionForm.discord_url}
                          onChange={(e) => setCollectionForm({ ...collectionForm, discord_url: e.target.value })}
                        />
                      </div>

                      <div>
                        <Label htmlFor="collection-twitter">Twitter URL</Label>
                        <Input
                          id="collection-twitter"
                          placeholder="https://twitter.com/username"
                          value={collectionForm.twitter_url}
                          onChange={(e) => setCollectionForm({ ...collectionForm, twitter_url: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>

                  <Button
                    onClick={handleCreateCollection}
                    disabled={!collectionForm.name || loading}
                    className="w-full"
                    size="lg"
                  >
                    {loading ? 'Creating...' : 'Create Collection'}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </main>

      <Footer />
    </div>
  );
}