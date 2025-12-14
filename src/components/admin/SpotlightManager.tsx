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
import { Plus, Trash2, Star, Loader2, Pencil } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export function SpotlightManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  
  // Form fields
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [buttonText, setButtonText] = useState("Learn More");
  const [targetUrl, setTargetUrl] = useState("");
  const [priority, setPriority] = useState(100);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);

  // Fetch spotlight items
  const { data: spotlightItems = [] } = useQuery({
    queryKey: ['spotlight-items-admin'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('spotlight_items')
        .select('*')
        .eq('is_active', true)
        .order('priority', { ascending: false });
      
      if (error) throw error;
      return data;
    }
  });

  // Upload image to R2 via Supabase Storage
  const uploadImage = async (file: File): Promise<string> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${crypto.randomUUID()}.${fileExt}`;
    const filePath = `spotlight/${fileName}`;
    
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
      if (!title || !targetUrl) {
        throw new Error("Title and Target URL are required");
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
        throw new Error("Image is required");
      }
      
      const { error } = await supabase
        .from('spotlight_items')
        .insert({
          title,
          subtitle: subtitle || null,
          description: description || null,
          image_url: imageUrl,
          button_text: buttonText || 'Learn More',
          target_url: targetUrl,
          priority
        });
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['spotlight-items-admin'] });
      queryClient.invalidateQueries({ queryKey: ['spotlight-items'] });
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
      queryClient.invalidateQueries({ queryKey: ['spotlight-items'] });
      toast({ title: "Removed from spotlight" });
    },
    onError: () => {
      toast({
        title: "Failed to remove from spotlight",
        variant: "destructive"
      });
    }
  });

  // Edit spotlight item
  const editMutation = useMutation({
    mutationFn: async () => {
      if (!editingItem || !title || !targetUrl) {
        throw new Error("Title and Target URL are required");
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
        throw new Error("Image is required");
      }
      
      const { error } = await supabase
        .from('spotlight_items')
        .update({
          title,
          subtitle: subtitle || null,
          description: description || null,
          image_url: imageUrl,
          button_text: buttonText || 'Learn More',
          target_url: targetUrl,
          priority
        })
        .eq('id', editingItem.id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['spotlight-items-admin'] });
      queryClient.invalidateQueries({ queryKey: ['spotlight-items'] });
      toast({ title: "Spotlight updated!" });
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
    setTitle("");
    setSubtitle("");
    setDescription("");
    setButtonText("Learn More");
    setTargetUrl("");
    setPriority(100);
    setImageFile(null);
    setImagePreview("");
  };

  const openEditDialog = (item: any) => {
    setEditingItem(item);
    setTitle(item.title || "");
    setSubtitle(item.subtitle || "");
    setDescription(item.description || "");
    setButtonText(item.button_text || "Learn More");
    setTargetUrl(item.target_url || "");
    setPriority(item.priority || 100);
    setImagePreview(item.image_url || "");
    setImageFile(null);
    setIsEditOpen(true);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Spotlight Management</CardTitle>
            <CardDescription>
              Manage featured content in the spotlight carousel section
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
                <div>
                  <Label>Title *</Label>
                  <Input
                    placeholder="The Shard Awakening"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-2"
                  />
                </div>

                <div>
                  <Label>Subtitle</Label>
                  <Input
                    placeholder="By Lumio Team"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    className="mt-2"
                  />
                </div>

                <div>
                  <Label>Description</Label>
                  <Textarea
                    placeholder="Exclusive NFT collection featuring 100 unique shards"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="mt-2"
                    rows={3}
                  />
                </div>

                <div>
                  <Label>Image *</Label>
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
                      className="mt-2 w-full h-32 object-cover rounded"
                    />
                  )}
                </div>

                <div>
                  <Label>Button Text</Label>
                  <Input
                    placeholder="Learn More"
                    value={buttonText}
                    onChange={(e) => setButtonText(e.target.value)}
                    className="mt-2"
                  />
                </div>

                <div>
                  <Label>Target URL *</Label>
                  <Input
                    placeholder="/collection/0x... or https://..."
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    className="mt-2"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Internal links start with / or external with https://
                  </p>
                </div>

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
                    "Add to Spotlight"
                  )}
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
              <TableHead>Image</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Subtitle</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {spotlightItems.map((item: any) => (
              <TableRow key={item.id}>
                <TableCell>
                  <img 
                    src={item.image_url} 
                    alt={item.title} 
                    className="w-16 h-16 object-cover rounded"
                  />
                </TableCell>
                <TableCell className="font-medium">{item.title}</TableCell>
                <TableCell className="text-muted-foreground">{item.subtitle || '-'}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Star className="h-3 w-3 text-yellow-500" />
                    {item.priority}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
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
      </CardContent>

        {/* Edit Dialog */}
        <Dialog open={isEditOpen} onOpenChange={(open) => {
          setIsEditOpen(open);
          if (!open) {
            setEditingItem(null);
            resetForm();
          }
        }}>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Spotlight Item</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Title *</Label>
                <Input
                  placeholder="The Shard Awakening"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-2"
                />
              </div>

              <div>
                <Label>Subtitle</Label>
                <Input
                  placeholder="By Lumio Team"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="mt-2"
                />
              </div>

              <div>
                <Label>Description</Label>
                <Textarea
                  placeholder="Exclusive NFT collection featuring 100 unique shards"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-2"
                  rows={3}
                />
              </div>

              <div>
                <Label>Image</Label>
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
                    className="mt-2 w-full h-32 object-cover rounded"
                  />
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  Leave empty to keep current image
                </p>
              </div>

              <div>
                <Label>Button Text</Label>
                <Input
                  placeholder="Learn More"
                  value={buttonText}
                  onChange={(e) => setButtonText(e.target.value)}
                  className="mt-2"
                />
              </div>

              <div>
                <Label>Target URL *</Label>
                <Input
                  placeholder="/collection/0x... or https://..."
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  className="mt-2"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Internal links start with / or external with https://
                </p>
              </div>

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
