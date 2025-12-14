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
import { Switch } from "@/components/ui/switch";
import { Plus, Trash2, Star, Loader2, Calendar, ExternalLink, Pencil } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

export function LiveMintSpotlightManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  
  // Form fields
  const [collectionAddress, setCollectionAddress] = useState("");
  const [collectionName, setCollectionName] = useState("");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [buttonText, setButtonText] = useState("MINT YOUR OG BADGE");
  const [mintStartDate, setMintStartDate] = useState("");
  const [mintEndDate, setMintEndDate] = useState("");
  const [priority, setPriority] = useState(100);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);

  // Fetch spotlight items
  const { data: spotlightItems = [] } = useQuery({
    queryKey: ['live-mint-spotlight-admin'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('live_mint_spotlight')
        .select('*')
        .order('priority', { ascending: false });
      
      if (error) throw error;
      return data;
    }
  });

  // Upload image to R2 via Supabase Storage
  const uploadImage = async (file: File): Promise<string> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${crypto.randomUUID()}.${fileExt}`;
    const filePath = `live-mint-spotlight/${fileName}`;
    
    const { error: uploadError } = await supabase.storage
      .from('nft-images')
      .upload(filePath, file);
    
    if (uploadError) throw uploadError;
    
    const { data: { publicUrl } } = supabase.storage
      .from('nft-images')
      .getPublicUrl(filePath);
    
    return publicUrl;
  };

  // Add spotlight item
  const addMutation = useMutation({
    mutationFn: async () => {
      if (!collectionAddress || !collectionName || !title) {
        throw new Error("Collection address, name, and title are required");
      }

      let imageUrl = imagePreview;
      
      // Upload image if file is selected
      if (imageFile) {
        setUploadingImage(true);
        try {
          imageUrl = await uploadImage(imageFile);
        } finally {
          setUploadingImage(false);
        }
      }

      if (!imageUrl) {
        throw new Error("Banner image is required");
      }
      
      const { error } = await supabase
        .from('live_mint_spotlight')
        .insert({
          collection_address: collectionAddress,
          collection_name: collectionName,
          title,
          subtitle: subtitle || null,
          description: description || null,
          banner_image: imageUrl,
          button_text: buttonText || 'MINT NOW',
          mint_start_date: mintStartDate || null,
          mint_end_date: mintEndDate || null,
          priority,
          is_active: true
        });
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['live-mint-spotlight-admin'] });
      queryClient.invalidateQueries({ queryKey: ['live-mint-spotlight'] });
      toast({ title: "Live Mint Spotlight added!" });
      setIsOpen(false);
      resetForm();
    },
    onError: (error: any) => {
      toast({
        title: "Failed to add spotlight",
        description: error?.message,
        variant: "destructive"
      });
    }
  });

  // Toggle active status
  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const { error } = await supabase
        .from('live_mint_spotlight')
        .update({ is_active: isActive })
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['live-mint-spotlight-admin'] });
      queryClient.invalidateQueries({ queryKey: ['live-mint-spotlight'] });
      toast({ title: "Status updated" });
    },
    onError: () => {
      toast({
        title: "Failed to update status",
        variant: "destructive"
      });
    }
  });

  // Remove spotlight item
  const removeMutation = useMutation({
    mutationFn: async (itemId: string) => {
      const { error } = await supabase
        .from('live_mint_spotlight')
        .delete()
        .eq('id', itemId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['live-mint-spotlight-admin'] });
      queryClient.invalidateQueries({ queryKey: ['live-mint-spotlight'] });
      toast({ title: "Spotlight removed" });
    },
    onError: () => {
      toast({
        title: "Failed to remove spotlight",
        variant: "destructive"
      });
    }
  });

  // Edit spotlight item
  const editMutation = useMutation({
    mutationFn: async () => {
      if (!editingItem || !collectionAddress || !collectionName || !title) {
        throw new Error("Collection address, name, and title are required");
      }

      let imageUrl = imagePreview;
      
      // Upload new image if file is selected
      if (imageFile) {
        setUploadingImage(true);
        try {
          imageUrl = await uploadImage(imageFile);
        } finally {
          setUploadingImage(false);
        }
      }

      if (!imageUrl) {
        throw new Error("Banner image is required");
      }
      
      const { error } = await supabase
        .from('live_mint_spotlight')
        .update({
          collection_address: collectionAddress,
          collection_name: collectionName,
          title,
          subtitle: subtitle || null,
          description: description || null,
          banner_image: imageUrl,
          button_text: buttonText || 'MINT NOW',
          mint_start_date: mintStartDate || null,
          mint_end_date: mintEndDate || null,
          priority
        })
        .eq('id', editingItem.id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['live-mint-spotlight-admin'] });
      queryClient.invalidateQueries({ queryKey: ['live-mint-spotlight'] });
      toast({ title: "Live Mint Spotlight updated!" });
      setIsEditOpen(false);
      setEditingItem(null);
      resetForm();
    },
    onError: (error: any) => {
      toast({
        title: "Failed to update spotlight",
        description: error?.message,
        variant: "destructive"
      });
    }
  });

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const resetForm = () => {
    setCollectionAddress("");
    setCollectionName("");
    setTitle("");
    setSubtitle("");
    setDescription("");
    setButtonText("MINT YOUR OG BADGE");
    setMintStartDate("");
    setMintEndDate("");
    setPriority(100);
    setImageFile(null);
    setImagePreview("");
  };

  const openEditDialog = (item: any) => {
    setEditingItem(item);
    setCollectionAddress(item.collection_address || "");
    setCollectionName(item.collection_name || "");
    setTitle(item.title || "");
    setSubtitle(item.subtitle || "");
    setDescription(item.description || "");
    setButtonText(item.button_text || "MINT YOUR OG BADGE");
    // Format dates for datetime-local input
    setMintStartDate(item.mint_start_date ? new Date(item.mint_start_date).toISOString().slice(0, 16) : "");
    setMintEndDate(item.mint_end_date ? new Date(item.mint_end_date).toISOString().slice(0, 16) : "");
    setPriority(item.priority || 100);
    setImagePreview(item.banner_image || "");
    setImageFile(null);
    setIsEditOpen(true);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Star className="h-5 w-5 text-yellow-500" />
              Live Mint Spotlight
            </CardTitle>
            <CardDescription>
              Configure the featured mint banner on the Live page with countdown timer
            </CardDescription>
          </div>
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Spotlight
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Add Live Mint Spotlight</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Collection Address *</Label>
                    <Input
                      placeholder="0x..."
                      value={collectionAddress}
                      onChange={(e) => setCollectionAddress(e.target.value)}
                      className="mt-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <Label>Collection Name *</Label>
                    <Input
                      placeholder="Lumio OG Seal"
                      value={collectionName}
                      onChange={(e) => setCollectionName(e.target.value)}
                      className="mt-2"
                    />
                  </div>
                </div>

                <div>
                  <Label>Title *</Label>
                  <Input
                    placeholder="LUMIO OG SEAL PHASE MINE"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-2"
                  />
                </div>

                <div>
                  <Label>Subtitle</Label>
                  <Input
                    placeholder="Exclusive for Founders. Limited Edition. Blockchain Certified."
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    className="mt-2"
                  />
                </div>

                <div>
                  <Label>Description (optional)</Label>
                  <Textarea
                    placeholder="Additional details about the mint..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="mt-2"
                    rows={2}
                  />
                </div>

                <div>
                  <Label>Banner Image *</Label>
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="mt-2"
                  />
                  {imagePreview && (
                    <img 
                      src={imagePreview} 
                      alt="Preview" 
                      className="mt-2 w-full h-40 object-cover rounded"
                    />
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    Recommended: 1920x640px (3:1 aspect ratio)
                  </p>
                </div>

                <div>
                  <Label>Button Text</Label>
                  <Input
                    placeholder="MINT YOUR OG BADGE"
                    value={buttonText}
                    onChange={(e) => setButtonText(e.target.value)}
                    className="mt-2"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      Mint Start Date
                    </Label>
                    <Input
                      type="datetime-local"
                      value={mintStartDate}
                      onChange={(e) => setMintStartDate(e.target.value)}
                      className="mt-2"
                    />
                  </div>
                  <div>
                    <Label className="flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      Mint End Date
                    </Label>
                    <Input
                      type="datetime-local"
                      value={mintEndDate}
                      onChange={(e) => setMintEndDate(e.target.value)}
                      className="mt-2"
                    />
                  </div>
                </div>

                <div>
                  <Label>Priority (higher = shown first)</Label>
                  <Input
                    type="number"
                    placeholder="100"
                    value={priority}
                    onChange={(e) => setPriority(Number(e.target.value))}
                    className="mt-2"
                  />
                </div>

                <Button
                  onClick={() => addMutation.mutate()}
                  disabled={addMutation.isPending || uploadingImage}
                  className="w-full"
                >
                  {uploadingImage ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Uploading Image...
                    </>
                  ) : addMutation.isPending ? (
                    "Adding..."
                  ) : (
                    "Add Live Mint Spotlight"
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {spotlightItems.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No live mint spotlights configured. Add one to promote a collection on the Live page.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Banner</TableHead>
                <TableHead>Collection</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Schedule</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Active</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {spotlightItems.map((item: any) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <img 
                      src={item.banner_image} 
                      alt={item.title} 
                      className="w-24 h-16 object-cover rounded"
                    />
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{item.collection_name}</div>
                    <div className="text-xs text-muted-foreground font-mono">
                      {item.collection_address.slice(0, 8)}...
                    </div>
                  </TableCell>
                  <TableCell className="font-medium max-w-[200px] truncate">
                    {item.title}
                  </TableCell>
                  <TableCell>
                    <div className="text-xs space-y-1">
                      {item.mint_start_date && (
                        <div>Start: {format(new Date(item.mint_start_date), 'MMM d, HH:mm')}</div>
                      )}
                      {item.mint_end_date && (
                        <div>End: {format(new Date(item.mint_end_date), 'MMM d, HH:mm')}</div>
                      )}
                      {!item.mint_start_date && !item.mint_end_date && (
                        <span className="text-muted-foreground">No schedule</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Star className="h-3 w-3 text-yellow-500" />
                      {item.priority}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={item.is_active}
                      onCheckedChange={(checked) => 
                        toggleActiveMutation.mutate({ id: item.id, isActive: checked })
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditDialog(item)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => window.open(`/live/${item.collection_address}`, '_blank')}
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeMutation.mutate(item.id)}
                        disabled={removeMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

        {/* Edit Dialog */}
        <Dialog open={isEditOpen} onOpenChange={(open) => {
          setIsEditOpen(open);
          if (!open) {
            setEditingItem(null);
            resetForm();
          }
        }}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Live Mint Spotlight</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Collection Address *</Label>
                  <Input
                    placeholder="0x..."
                    value={collectionAddress}
                    onChange={(e) => setCollectionAddress(e.target.value)}
                    className="mt-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <Label>Collection Name *</Label>
                  <Input
                    placeholder="Lumio OG Seal"
                    value={collectionName}
                    onChange={(e) => setCollectionName(e.target.value)}
                    className="mt-2"
                  />
                </div>
              </div>

              <div>
                <Label>Title *</Label>
                <Input
                  placeholder="LUMIO OG SEAL PHASE MINE"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-2"
                />
              </div>

              <div>
                <Label>Subtitle</Label>
                <Input
                  placeholder="Exclusive for Founders. Limited Edition. Blockchain Certified."
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="mt-2"
                />
              </div>

              <div>
                <Label>Description (optional)</Label>
                <Textarea
                  placeholder="Additional details about the mint..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-2"
                  rows={2}
                />
              </div>

              <div>
                <Label>Banner Image</Label>
                <Input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="mt-2"
                />
                {imagePreview && (
                  <img 
                    src={imagePreview} 
                    alt="Preview" 
                    className="mt-2 w-full h-40 object-cover rounded"
                  />
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  Leave empty to keep current image. Recommended: 1920x640px (3:1 aspect ratio)
                </p>
              </div>

              <div>
                <Label>Button Text</Label>
                <Input
                  placeholder="MINT YOUR OG BADGE"
                  value={buttonText}
                  onChange={(e) => setButtonText(e.target.value)}
                  className="mt-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Mint Start Date
                  </Label>
                  <Input
                    type="datetime-local"
                    value={mintStartDate}
                    onChange={(e) => setMintStartDate(e.target.value)}
                    className="mt-2"
                  />
                </div>
                <div>
                  <Label className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Mint End Date
                  </Label>
                  <Input
                    type="datetime-local"
                    value={mintEndDate}
                    onChange={(e) => setMintEndDate(e.target.value)}
                    className="mt-2"
                  />
                </div>
              </div>

              <div>
                <Label>Priority (higher = shown first)</Label>
                <Input
                  type="number"
                  placeholder="100"
                  value={priority}
                  onChange={(e) => setPriority(Number(e.target.value))}
                  className="mt-2"
                />
              </div>

              <Button
                onClick={() => editMutation.mutate()}
                disabled={editMutation.isPending || uploadingImage}
                className="w-full"
              >
                {uploadingImage ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Uploading Image...
                  </>
                ) : editMutation.isPending ? (
                  "Saving..."
                ) : (
                  "Save Changes"
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </Card>
    );
}