import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Star, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useWallet } from "@/hooks/useWallet";
import { z } from "zod";
const spotlightSchema = z.object({
  collection_id: z.string().uuid().optional(),
  contract_address: z.string().optional(),
  priority: z.number().min(0).max(1000)
}).refine(data => data.collection_id || data.contract_address, {
  message: "Either collection ID or contract address is required"
});
export function SpotlightManager() {
  const {
    toast
  } = useToast();
  const queryClient = useQueryClient();
  const { address } = useWallet();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedCollection, setSelectedCollection] = useState("");
  const [manualContractAddress, setManualContractAddress] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [priority, setPriority] = useState(100);
  const [spotlightUrl, setSpotlightUrl] = useState("");
  const [spotlightAction, setSpotlightAction] = useState("view_creator");
  const [customImage, setCustomImage] = useState("");
  const [imageInputType, setImageInputType] = useState<"url" | "file">("url");
  const [uploadingImage, setUploadingImage] = useState(false);
  
  // New state for spotlight type
  const [spotlightType, setSpotlightType] = useState<"collection" | "advertisement">("collection");
  const [customTitle, setCustomTitle] = useState("");
  const [customDescription, setCustomDescription] = useState("");
  const [customButtonText, setCustomButtonText] = useState("");

  // Fetch all user contracts (for manual contract address search)
  const {
    data: userContracts = []
  } = useQuery({
    queryKey: ['all-user-contracts', searchTerm],
    queryFn: async () => {
      let query = supabase.from('user_contracts').select('*, users!user_contracts_user_id_fkey(display_name, wallet_address)').order('deployed_at', {
        ascending: false
      });
      if (searchTerm) {
        query = query.or(`contract_address.ilike.%${searchTerm}%,contract_name.ilike.%${searchTerm}%`);
      }
      const {
        data,
        error
      } = await query.limit(50);
      if (error) throw error;
      return data;
    },
    enabled: searchTerm.length > 2
  });

  // Fetch all user contracts
  const {
    data: collections = []
  } = useQuery({
    queryKey: ['all-user-contracts-spotlight'],
    queryFn: async () => {
      const {
        data,
        error
      } = await supabase.from('user_contracts').select('id, contract_name, contract_address, display_image, user_id, is_spotlight, spotlight_priority').order('deployed_at', {
        ascending: false
      });
      if (error) throw error;
      return data;
    }
  });

  // Fetch spotlight collections
  const {
    data: spotlightCollections = []
  } = useQuery({
    queryKey: ['spotlight-collections-admin'],
    queryFn: async () => {
      const {
        data,
        error
      } = await supabase.from('user_contracts').select(`
          id,
          contract_name,
          contract_address,
          display_image,
          spotlight_priority,
          spotlight_url,
          spotlight_action,
          spotlight_image,
          user_id,
          users!user_contracts_user_id_fkey (
            display_name,
            wallet_address
          )
        `).eq('is_spotlight', true).order('spotlight_priority', {
        ascending: false
      });
      if (error) throw error;
      return data;
    }
  });

  // Add to spotlight
  const addMutation = useMutation({
    mutationFn: async ({
      collectionId,
      priority,
      url,
      action,
      customImage,
      spotlightType,
      title,
      description,
      buttonText
    }: {
      collectionId?: string;
      priority: number;
      url?: string;
      action: string;
      customImage?: string;
      spotlightType: string;
      title?: string;
      description?: string;
      buttonText?: string;
    }) => {
      const updateData: any = {
        is_spotlight: true,
        spotlight_priority: priority,
        spotlight_url: url || null,
        spotlight_action: action,
        spotlight_image: customImage || null,
        spotlight_type: spotlightType,
        spotlight_title: title || null,
        spotlight_description: description || null,
        spotlight_button_text: buttonText || null
      };

      if (spotlightType === "collection" && collectionId) {
        // Update existing collection
        const { error } = await supabase
          .from('user_contracts')
          .update(updateData)
          .eq('id', collectionId);
        if (error) throw error;
      } else if (spotlightType === "advertisement") {
        // Insert new advertisement row
        // Get user_id from database using wallet address
        if (!address) {
          throw new Error("Wallet not connected");
        }

        console.log('=== Getting user ID for wallet:', address);
        
        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', address.toLowerCase())
          .single();
        
        if (userError || !userData) {
          console.error('User lookup error:', userError);
          throw new Error("User not found in database. Please ensure your wallet is registered.");
        }

        const userId = userData.id;
        console.log('=== Found user ID:', userId);

        // Generate unique contract address for advertisement
        const uniqueId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
        const adContractAddress = `0xAD${uniqueId.replace(/[^0-9]/g, '').substring(0, 38)}`;

        const insertData = {
          contract_address: adContractAddress,
          contract_name: title || 'Advertisement',
          contract_symbol: 'AD',
          is_public: true,
          user_id: userId,
          deployed_at: new Date().toISOString(),
          total_minted: 0,
          max_supply: 0,
          base_uri: '',
          is_spotlight: true,
          spotlight_priority: priority,
          spotlight_url: url || '',
          spotlight_action: action || 'custom_url',
          spotlight_image: customImage || '',
          spotlight_type: spotlightType,
          spotlight_title: title || '',
          spotlight_description: description || '',
          spotlight_button_text: buttonText || ''
        };

        console.log('=== Attempting to insert advertisement ===');
        console.log('Insert data:', JSON.stringify(insertData, null, 2));

        const { data: insertedData, error } = await supabase
          .from('user_contracts')
          .insert(insertData)
          .select();
          
        if (error) {
          console.error('=== Advertisement insert error ===');
          console.error('Error object:', error);
          console.error('Error code:', error.code);
          console.error('Error message:', error.message);
          console.error('Error details:', error.details);
          console.error('Error hint:', error.hint);
          throw new Error(error.message || 'Failed to insert advertisement');
        }
        
        console.log('=== Advertisement inserted successfully ===');
        console.log('Inserted data:', insertedData);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['spotlight-collections-admin']
      });
      queryClient.invalidateQueries({
        queryKey: ['spotlight-collections']
      });
      queryClient.invalidateQueries({
        queryKey: ['all-collections']
      });
      queryClient.invalidateQueries({
        queryKey: ['spotlight-projects']
      });
      toast({
        title: "Added to spotlight"
      });
      setIsOpen(false);
      setSelectedCollection("");
      setPriority(100);
      setSpotlightUrl("");
      setSpotlightAction("view_creator");
      setCustomImage("");
      setImageInputType("url");
      setSpotlightType("collection");
      setCustomTitle("");
      setCustomDescription("");
      setCustomButtonText("");
    },
    onError: (error: any) => {
      console.error('Add to spotlight error:', error);
      toast({
        title: "Failed to add to spotlight",
        description: error?.message || "Please check console for details",
        variant: "destructive"
      });
    }
  });

  // Remove from spotlight
  const removeMutation = useMutation({
    mutationFn: async ({ collectionId, isAdvertisement }: { collectionId: string; isAdvertisement: boolean }) => {
      if (isAdvertisement) {
        // Delete advertisement entries completely
        const { error } = await supabase
          .from('user_contracts')
          .delete()
          .eq('id', collectionId);
        if (error) throw error;
      } else {
        // Just unmark collections from spotlight
        const { error } = await supabase
          .from('user_contracts')
          .update({
            is_spotlight: false,
            spotlight_priority: 0
          })
          .eq('id', collectionId);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['spotlight-collections-admin']
      });
      queryClient.invalidateQueries({
        queryKey: ['spotlight-collections']
      });
      queryClient.invalidateQueries({
        queryKey: ['all-collections']
      });
      queryClient.invalidateQueries({
        queryKey: ['spotlight-projects']
      });
      toast({
        title: "Removed from spotlight"
      });
    },
    onError: () => {
      toast({
        title: "Failed to remove from spotlight",
        variant: "destructive"
      });
    }
  });
  const handleImageUpload = async (file: File) => {
    setUploadingImage(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `spotlight-${Date.now()}.${fileExt}`;
      const filePath = `spotlight/${fileName}`;
      const {
        error: uploadError
      } = await supabase.storage.from('nft-images').upload(filePath, file);
      if (uploadError) throw uploadError;
      const {
        data: {
          publicUrl
        }
      } = supabase.storage.from('nft-images').getPublicUrl(filePath);
      setCustomImage(publicUrl);
      toast({
        title: "Image uploaded successfully"
      });
    } catch (error) {
      toast({
        title: "Failed to upload image",
        variant: "destructive"
      });
    } finally {
      setUploadingImage(false);
    }
  };
  const handleAdd = () => {
    try {
      if (spotlightType === "collection") {
        spotlightSchema.parse({
          collection_id: selectedCollection || undefined,
          contract_address: manualContractAddress || undefined,
          priority: priority
        });
      } else {
        // For advertisements, validate custom fields
        if (!customTitle || !customImage || !spotlightUrl) {
          toast({
            title: "Please provide title, image, and URL for advertisement",
            variant: "destructive"
          });
          return;
        }
      }
      
      addMutation.mutate({
        collectionId: selectedCollection,
        priority,
        url: spotlightUrl,
        action: spotlightType === "advertisement" ? "custom_url" : spotlightAction,
        customImage: customImage || undefined,
        spotlightType,
        title: customTitle || undefined,
        description: customDescription || undefined,
        buttonText: customButtonText || undefined
      });
    } catch (error) {
      toast({
        title: spotlightType === "collection" 
          ? "Please select a collection and set priority"
          : "Please fill required fields",
        variant: "destructive"
      });
    }
  };
  const availableCollections = collections.filter(c => !c.is_spotlight);
  return <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Spotlight Management</CardTitle>
            <CardDescription>
              Manage featured projects in the spotlight section
            </CardDescription>
          </div>
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add to Spotlight
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Add to Spotlight</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                {/* Spotlight Type Toggle */}
                <div>
                  <Label>Spotlight Type</Label>
                  <div className="flex gap-2 mt-2">
                    <Button
                      type="button"
                      variant={spotlightType === "collection" ? "default" : "outline"}
                      onClick={() => setSpotlightType("collection")}
                      className="flex-1"
                    >
                      Collection
                    </Button>
                    <Button
                      type="button"
                      variant={spotlightType === "advertisement" ? "default" : "outline"}
                      onClick={() => setSpotlightType("advertisement")}
                      className="flex-1"
                    >
                      Advertisement
                    </Button>
                  </div>
                </div>

                {/* Conditional Fields Based on Type */}
                {spotlightType === "collection" ? (
                  <>
                    <div>
                      <Label>Search Contract Address or Collection</Label>
                      <div className="relative mt-2">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input placeholder="Search by contract address or name..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-9" />
                      </div>
                      {searchTerm.length > 2 && userContracts.length > 0 && <div className="mt-2 max-h-60 overflow-y-auto border rounded-md">
                          {userContracts.map((contract: any) => <div key={contract.id} className="p-3 hover:bg-muted cursor-pointer border-b last:border-0" onClick={() => {
                        setManualContractAddress(contract.contract_address);
                        setSearchTerm(contract.contract_name);
                        setSelectedCollection(contract.id);
                      }}>
                              <div className="font-medium">{contract.contract_name}</div>
                              <div className="text-xs text-muted-foreground font-mono">
                                {contract.contract_address}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                By: {contract.users?.display_name || 'Unknown'}
                              </div>
                            </div>)}
                        </div>}
                    </div>
                    <div>
                      <Label>Or Select from Collections</Label>
                      <select value={selectedCollection} onChange={e => setSelectedCollection(e.target.value)} className="w-full mt-2 p-2 border rounded-md bg-slate-900">
                        <option value="">Select a collection</option>
                        {availableCollections.map((col: any) => <option key={col.id} value={col.id}>
                            {col.contract_name}
                          </option>)}
                      </select>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Advertisement Custom Fields */}
                    <div>
                      <Label>Advertisement Title *</Label>
                      <Input
                        placeholder="Enter custom title"
                        value={customTitle}
                        onChange={e => setCustomTitle(e.target.value)}
                        className="mt-2"
                      />
                    </div>
                    <div>
                      <Label>Description (Optional)</Label>
                      <Textarea
                        placeholder="Enter custom description"
                        value={customDescription}
                        onChange={e => setCustomDescription(e.target.value)}
                        className="mt-2"
                        rows={3}
                      />
                    </div>
                    <div>
                      <Label>Button Text (Optional)</Label>
                      <Input
                        placeholder="e.g., Learn More, Join Now"
                        value={customButtonText}
                        onChange={e => setCustomButtonText(e.target.value)}
                        className="mt-2"
                      />
                    </div>
                  </>
                )}
                <div>
                  <Label>Priority (higher = shown first)</Label>
                  <Input type="number" min="0" max="1000" value={priority} onChange={e => setPriority(parseInt(e.target.value))} className="mt-2" />
                </div>
                
                {/* Action Type - Different for Collection vs Advertisement */}
                {spotlightType === "collection" ? (
                  <>
                    <div>
                      <Label>Action Type</Label>
                      <select value={spotlightAction} onChange={e => setSpotlightAction(e.target.value)} className="w-full mt-2 p-2 border rounded-md bg-slate-900">
                        <option value="view_creator">View Creator Profile</option>
                        <option value="custom_url">Custom URL</option>
                      </select>
                    </div>
                    {spotlightAction === 'custom_url' && <div>
                        <Label>Custom URL</Label>
                        <Input type="url" placeholder="https://example.com" value={spotlightUrl} onChange={e => setSpotlightUrl(e.target.value)} className="mt-2" />
                      </div>}
                  </>
                ) : (
                  <>
                    <div>
                      <Label>Custom URL *</Label>
                      <Input 
                        type="url" 
                        placeholder="https://example.com" 
                        value={spotlightUrl} 
                        onChange={e => setSpotlightUrl(e.target.value)} 
                        className="mt-2"
                        required
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        URL where users will be directed when clicking the advertisement
                      </p>
                    </div>
                  </>
                )}
                <div>
                  <Label>Custom Spotlight Image (Optional)</Label>
                  <div className="mt-2 space-y-3">
                    <div className="flex gap-2">
                      <Button type="button" variant={imageInputType === "url" ? "default" : "outline"} size="sm" onClick={() => setImageInputType("url")}>
                        URL
                      </Button>
                      <Button type="button" variant={imageInputType === "file" ? "default" : "outline"} size="sm" onClick={() => setImageInputType("file")}>
                        Upload File
                      </Button>
                    </div>
                    {imageInputType === "url" ? <Input type="url" placeholder="https://example.com/image.jpg" value={customImage} onChange={e => setCustomImage(e.target.value)} /> : <Input type="file" accept="image/*" onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) handleImageUpload(file);
                  }} disabled={uploadingImage} />}
                    {customImage && <div className="relative w-full h-32 border rounded-md overflow-hidden">
                        <img src={customImage} alt="Preview" className="w-full h-full object-cover" />
                      </div>}
                  </div>
                </div>
                <Button onClick={handleAdd} className="w-full" disabled={uploadingImage}>
                  {uploadingImage ? "Uploading..." : "Add to Spotlight"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Collection/Title</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Creator/Link</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {spotlightCollections.length === 0 ? <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  No collections in spotlight
                </TableCell>
              </TableRow> : spotlightCollections.map((col: any) => {
                const isAdvertisement = col.spotlight_type === "advertisement";
                return <TableRow key={col.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {(col.spotlight_image || col.display_image) && <img src={col.spotlight_image || col.display_image} alt="" className="w-10 h-10 rounded object-cover" />}
                      <div>
                        <div className="font-medium">
                          {isAdvertisement && col.spotlight_title ? col.spotlight_title : col.contract_name}
                        </div>
                        {!isAdvertisement && (
                          <div className="text-sm text-muted-foreground line-clamp-1 font-mono text-xs">
                            {col.contract_address}
                          </div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={isAdvertisement ? "default" : "secondary"} className="text-xs">
                      {isAdvertisement ? "📢 Ad" : "📦 Collection"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {isAdvertisement ? (
                      <Badge variant="outline" className="text-xs">
                        {col.spotlight_url ? '🔗 Custom URL' : '👤 Creator Profile'}
                      </Badge>
                    ) : (
                      <div>
                        <div className="text-sm">
                          {col.users?.display_name || 'Unknown'}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {col.users?.wallet_address?.slice(0, 6)}...{col.users?.wallet_address?.slice(-4)}
                        </div>
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      <Star className="h-3 w-3 mr-1" />
                      {col.spotlight_priority}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Button 
                      variant="destructive" 
                      size="sm" 
                      onClick={() => removeMutation.mutate({ 
                        collectionId: col.id, 
                        isAdvertisement: isAdvertisement 
                      })}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>;
              })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>;
}