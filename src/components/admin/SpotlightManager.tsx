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

export function SpotlightManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedCollection, setSelectedCollection] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [priority, setPriority] = useState(100);
  const [spotlightType, setSpotlightType] = useState<"collection" | "advertisement">("collection");
  
  // Advertisement fields
  const [customTitle, setCustomTitle] = useState("");
  const [customDescription, setCustomDescription] = useState("");
  const [customImage, setCustomImage] = useState("");
  const [customButtonText, setCustomButtonText] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [imageInputType, setImageInputType] = useState<"url" | "file">("url");
  const [uploadingImage, setUploadingImage] = useState(false);

  // Fetch user contracts for search
  const { data: userContracts = [] } = useQuery({
    queryKey: ['all-user-contracts', searchTerm],
    queryFn: async () => {
      let query = supabase
        .from('user_contracts')
        .select('*, users!user_contracts_user_id_fkey(display_name, wallet_address)')
        .order('deployed_at', { ascending: false });
      
      if (searchTerm) {
        query = query.or(`contract_address.ilike.%${searchTerm}%,contract_name.ilike.%${searchTerm}%`);
      }
      
      const { data, error } = await query.limit(50);
      if (error) throw error;
      return data;
    },
    enabled: searchTerm.length > 2
  });

  // Fetch spotlight items
  const { data: spotlightItems = [] } = useQuery({
    queryKey: ['spotlight-items-admin'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('spotlight_items')
        .select(`
          id,
          type,
          priority,
          title,
          description,
          image_url,
          button_text,
          target_url,
          user_contracts!spotlight_items_collection_id_fkey (
            id,
            contract_name,
            contract_address,
            display_image,
            users!user_contracts_user_id_fkey (
              display_name,
              wallet_address
            )
          )
        `)
        .eq('is_active', true)
        .order('priority', { ascending: false });
      
      if (error) throw error;
      return data;
    }
  });

  // Add spotlight item
  const addMutation = useMutation({
    mutationFn: async () => {
      if (spotlightType === "collection") {
        if (!selectedCollection) {
          throw new Error("Please select a collection");
        }
        
        const { error } = await supabase
          .from('spotlight_items')
          .insert({
            type: 'collection',
            collection_id: selectedCollection,
            priority: priority
          });
        
        if (error) throw error;
      } else {
        // Advertisement
        if (!customTitle || !customImage || !targetUrl) {
          throw new Error("Please provide title, image, and URL for advertisement");
        }
        
        const { error } = await supabase
          .from('spotlight_items')
          .insert({
            type: 'advertisement',
            title: customTitle,
            description: customDescription || null,
            image_url: customImage,
            button_text: customButtonText || null,
            target_url: targetUrl,
            priority: priority
          });
        
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['spotlight-items-admin'] });
      queryClient.invalidateQueries({ queryKey: ['spotlight-collections'] });
      toast({ title: "Added to spotlight" });
      setIsOpen(false);
      resetForm();
    },
    onError: (error: any) => {
      toast({
        title: "Failed to add to spotlight",
        description: error?.message,
        variant: "destructive"
      });
    }
  });

  // Remove spotlight item
  const removeMutation = useMutation({
    mutationFn: async (itemId: string) => {
      const { error } = await supabase
        .from('spotlight_items')
        .delete()
        .eq('id', itemId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['spotlight-items-admin'] });
      queryClient.invalidateQueries({ queryKey: ['spotlight-collections'] });
      toast({ title: "Removed from spotlight" });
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
      
      const { error: uploadError } = await supabase.storage
        .from('nft-images')
        .upload(filePath, file);
      
      if (uploadError) throw uploadError;
      
      const { data: { publicUrl } } = supabase.storage
        .from('nft-images')
        .getPublicUrl(filePath);
      
      setCustomImage(publicUrl);
      toast({ title: "Image uploaded successfully" });
    } catch (error) {
      toast({
        title: "Failed to upload image",
        variant: "destructive"
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const resetForm = () => {
    setSelectedCollection("");
    setSearchTerm("");
    setPriority(100);
    setSpotlightType("collection");
    setCustomTitle("");
    setCustomDescription("");
    setCustomImage("");
    setCustomButtonText("");
    setTargetUrl("");
    setImageInputType("url");
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Spotlight Management</CardTitle>
            <CardDescription>
              Manage featured collections and advertisements in the spotlight section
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

                {/* Priority */}
                <div>
                  <Label>Priority (higher = more prominent)</Label>
                  <Input
                    type="number"
                    placeholder="100"
                    value={priority}
                    onChange={(e) => setPriority(Number(e.target.value))}
                    className="mt-2"
                  />
                </div>

                {/* Conditional Fields */}
                {spotlightType === "collection" ? (
                  <div>
                    <Label>Search Collection</Label>
                    <div className="relative mt-2">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search by contract address or name..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-9"
                      />
                    </div>
                    {searchTerm.length > 2 && userContracts.length > 0 && (
                      <div className="mt-2 max-h-60 overflow-y-auto border rounded-md">
                        {userContracts.map((contract: any) => (
                          <div
                            key={contract.id}
                            className="p-3 hover:bg-muted cursor-pointer border-b last:border-0"
                            onClick={() => {
                              setSelectedCollection(contract.id);
                              setSearchTerm(contract.contract_name);
                            }}
                          >
                            <div className="font-medium">{contract.contract_name}</div>
                            <div className="text-xs text-muted-foreground font-mono">
                              {contract.contract_address}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              By: {contract.users?.display_name || 'Unknown'}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <div>
                      <Label>Title *</Label>
                      <Input
                        placeholder="Advertisement title"
                        value={customTitle}
                        onChange={(e) => setCustomTitle(e.target.value)}
                        className="mt-2"
                      />
                    </div>
                    <div>
                      <Label>Description</Label>
                      <Textarea
                        placeholder="Advertisement description"
                        value={customDescription}
                        onChange={(e) => setCustomDescription(e.target.value)}
                        className="mt-2"
                        rows={3}
                      />
                    </div>
                    <div>
                      <Label>Image *</Label>
                      <div className="flex gap-2 mt-2 mb-2">
                        <Button
                          type="button"
                          variant={imageInputType === "url" ? "default" : "outline"}
                          onClick={() => setImageInputType("url")}
                          size="sm"
                        >
                          URL
                        </Button>
                        <Button
                          type="button"
                          variant={imageInputType === "file" ? "default" : "outline"}
                          onClick={() => setImageInputType("file")}
                          size="sm"
                        >
                          Upload
                        </Button>
                      </div>
                      {imageInputType === "url" ? (
                        <Input
                          placeholder="https://..."
                          value={customImage}
                          onChange={(e) => setCustomImage(e.target.value)}
                        />
                      ) : (
                        <Input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleImageUpload(file);
                          }}
                          disabled={uploadingImage}
                        />
                      )}
                      {customImage && (
                        <img src={customImage} alt="Preview" className="mt-2 w-full h-32 object-cover rounded" />
                      )}
                    </div>
                    <div>
                      <Label>Button Text</Label>
                      <Input
                        placeholder="Learn More"
                        value={customButtonText}
                        onChange={(e) => setCustomButtonText(e.target.value)}
                        className="mt-2"
                      />
                    </div>
                    <div>
                      <Label>Target URL *</Label>
                      <Input
                        placeholder="https://..."
                        value={targetUrl}
                        onChange={(e) => setTargetUrl(e.target.value)}
                        className="mt-2"
                      />
                    </div>
                  </>
                )}

                <Button
                  onClick={() => addMutation.mutate()}
                  disabled={addMutation.isPending}
                  className="w-full"
                >
                  {addMutation.isPending ? "Adding..." : "Add to Spotlight"}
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
              <TableHead>Type</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {spotlightItems.map((item: any) => (
              <TableRow key={item.id}>
                <TableCell>
                  <Badge variant={item.type === 'collection' ? 'default' : 'secondary'}>
                    {item.type}
                  </Badge>
                </TableCell>
                <TableCell>
                  {item.type === 'collection' 
                    ? item.user_contracts?.contract_name || 'Unknown'
                    : item.title
                  }
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Star className="h-3 w-3 text-yellow-500" />
                    {item.priority}
                  </div>
                </TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeMutation.mutate(item.id)}
                    disabled={removeMutation.isPending}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
