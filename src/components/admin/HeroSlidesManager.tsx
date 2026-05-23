/**
 * Hero Slides Manager
 * Admin interface for managing hero carousel slides (collections, events, adverts)
 */

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  Plus, 
  Edit, 
  Trash2, 
  ChevronUp, 
  ChevronDown,
  Eye,
  EyeOff,
  Calendar,
  ExternalLink,
  Image as ImageIcon,
  RefreshCw,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";

interface HeroSlide {
  id: string;
  slide_type: 'collection' | 'event' | 'advert';
  priority: number;
  is_active: boolean;
  collection_address?: string;
  title?: string;
  subtitle?: string;
  description?: string;
  image_url?: string;
  banner_url: string;
  link_url?: string;
  link_text?: string;
  stat1_label?: string;
  stat1_value?: string;
  stat2_label?: string;
  stat2_value?: string;
  start_date?: string;
  end_date?: string;
  created_at: string;
  updated_at: string;
}

interface SlideFormData {
  slide_type: 'collection' | 'event' | 'advert';
  title: string;
  subtitle: string;
  description: string;
  image_url: string;
  banner_url: string;
  link_url: string;
  link_text: string;
  stat1_label: string;
  stat1_value: string;
  stat2_label: string;
  stat2_value: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

const emptyForm: SlideFormData = {
  slide_type: 'event',
  title: '',
  subtitle: '',
  description: '',
  image_url: '',
  banner_url: '',
  link_url: '',
  link_text: '',
  stat1_label: '',
  stat1_value: '',
  stat2_label: '',
  stat2_value: '',
  start_date: '',
  end_date: '',
  is_active: true,
};

export function HeroSlidesManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSlide, setEditingSlide] = useState<HeroSlide | null>(null);
  const [formData, setFormData] = useState<SlideFormData>(emptyForm);
  const [saving, setSaving] = useState(false);

  // Fetch all hero slides
  const { data: slides = [], isLoading, refetch } = useQuery({
    queryKey: ['admin-hero-slides'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('hero_slides')
        .select('*')
        .order('priority', { ascending: true });

      if (error) throw error;
      return data as HeroSlide[];
    },
  });

  const openCreateDialog = () => {
    setEditingSlide(null);
    setFormData(emptyForm);
    setIsDialogOpen(true);
  };

  const openEditDialog = (slide: HeroSlide) => {
    setEditingSlide(slide);
    setFormData({
      slide_type: slide.slide_type,
      title: slide.title || '',
      subtitle: slide.subtitle || '',
      description: slide.description || '',
      image_url: slide.image_url || '',
      banner_url: slide.banner_url,
      link_url: slide.link_url || '',
      link_text: slide.link_text || '',
      stat1_label: slide.stat1_label || '',
      stat1_value: slide.stat1_value || '',
      stat2_label: slide.stat2_label || '',
      stat2_value: slide.stat2_value || '',
      start_date: slide.start_date || '',
      end_date: slide.end_date || '',
      is_active: slide.is_active,
    });
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.banner_url) {
      toast({
        title: "Validation Error",
        description: "Banner image URL is required",
        variant: "destructive",
      });
      return;
    }

    if ((formData.slide_type === 'event' || formData.slide_type === 'advert') && !formData.title) {
      toast({
        title: "Validation Error",
        description: "Title is required for events and adverts",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const slideData = {
        slide_type: formData.slide_type,
        title: formData.title || null,
        subtitle: formData.subtitle || null,
        description: formData.description || null,
        image_url: formData.image_url || null,
        banner_url: formData.banner_url,
        link_url: formData.link_url || null,
        link_text: formData.link_text || null,
        stat1_label: formData.stat1_label || null,
        stat1_value: formData.stat1_value || null,
        stat2_label: formData.stat2_label || null,
        stat2_value: formData.stat2_value || null,
        start_date: formData.start_date || null,
        end_date: formData.end_date || null,
        is_active: formData.is_active,
        priority: editingSlide ? editingSlide.priority : (slides.length + 1),
      };

      if (editingSlide) {
        const { error } = await supabase
          .from('hero_slides')
          .update(slideData)
          .eq('id', editingSlide.id);

        if (error) throw error;

        toast({
          title: "Slide Updated",
          description: "Hero slide has been updated successfully",
        });
      } else {
        const { error } = await supabase
          .from('hero_slides')
          .insert(slideData);

        if (error) throw error;

        toast({
          title: "Slide Created",
          description: "New hero slide has been created successfully",
        });
      }

      setIsDialogOpen(false);
      refetch();
      queryClient.invalidateQueries({ queryKey: ['hero-slides'] });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this slide?')) return;

    try {
      const { error } = await supabase
        .from('hero_slides')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({
        title: "Slide Deleted",
        description: "Hero slide has been deleted successfully",
      });

      refetch();
      queryClient.invalidateQueries({ queryKey: ['hero-slides'] });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleToggleActive = async (slide: HeroSlide) => {
    try {
      const { error } = await supabase
        .from('hero_slides')
        .update({ is_active: !slide.is_active })
        .eq('id', slide.id);

      if (error) throw error;

      toast({
        title: slide.is_active ? "Slide Deactivated" : "Slide Activated",
        description: `Slide has been ${slide.is_active ? 'hidden' : 'shown'} on homepage`,
      });

      refetch();
      queryClient.invalidateQueries({ queryKey: ['hero-slides'] });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleMovePriority = async (slide: HeroSlide, direction: 'up' | 'down') => {
    const currentIndex = slides.findIndex(s => s.id === slide.id);
    if (currentIndex === -1) return;
    
    const swapIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (swapIndex < 0 || swapIndex >= slides.length) return;

    const swapSlide = slides[swapIndex];

    try {
      // Swap priorities
      await supabase
        .from('hero_slides')
        .update({ priority: swapSlide.priority })
        .eq('id', slide.id);

      await supabase
        .from('hero_slides')
        .update({ priority: slide.priority })
        .eq('id', swapSlide.id);

      refetch();
      queryClient.invalidateQueries({ queryKey: ['hero-slides'] });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const getSlideTypeColor = (type: string) => {
    switch (type) {
      case 'collection': return 'default';
      case 'event': return 'secondary';
      case 'advert': return 'outline';
      default: return 'default';
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Hero Carousel Slides</CardTitle>
          <CardDescription>Loading...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Hero Carousel Slides</CardTitle>
            <CardDescription>
              Manage homepage hero carousel slides (collections, events, adverts)
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={openCreateDialog}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Slide
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh]">
                <DialogHeader>
                  <DialogTitle>
                    {editingSlide ? 'Edit Slide' : 'Create New Slide'}
                  </DialogTitle>
                  <DialogDescription>
                    {formData.slide_type === 'collection' && 'Showcase an NFT collection'}
                    {formData.slide_type === 'event' && 'Announce an event, launch, or milestone'}
                    {formData.slide_type === 'advert' && 'Promote a feature, partnership, or offer'}
                  </DialogDescription>
                </DialogHeader>

                <ScrollArea className="max-h-[60vh] pr-4">
                  <div className="space-y-4">
                    {/* Slide Type */}
                    <div className="space-y-2">
                      <Label>Slide Type</Label>
                      <Select
                        value={formData.slide_type}
                        onValueChange={(value: any) => setFormData({ ...formData, slide_type: value })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="event">Event / Announcement</SelectItem>
                          <SelectItem value="advert">Advertisement / Promotion</SelectItem>
                          <SelectItem value="collection">Collection (Advanced)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Title */}
                    <div className="space-y-2">
                      <Label>Title *</Label>
                      <Input
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        placeholder="e.g., Lumio NFT Launch Event"
                      />
                    </div>

                    {/* Subtitle */}
                    <div className="space-y-2">
                      <Label>Subtitle</Label>
                      <Input
                        value={formData.subtitle}
                        onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                        placeholder="e.g., Join us for the biggest NFT drop of the year"
                      />
                    </div>

                    {/* Banner Image */}
                    <div className="space-y-2">
                      <Label>Banner Image URL * (16:9 recommended)</Label>
                      <Input
                        value={formData.banner_url}
                        onChange={(e) => setFormData({ ...formData, banner_url: e.target.value })}
                        placeholder="https://..."
                      />
                      {formData.banner_url && (
                        <img 
                          src={formData.banner_url} 
                          alt="Banner preview" 
                          className="w-full h-32 object-cover rounded-md"
                        />
                      )}
                    </div>

                    {/* Logo/Profile Image */}
                    <div className="space-y-2">
                      <Label>Logo/Profile Image URL (optional)</Label>
                      <Input
                        value={formData.image_url}
                        onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                        placeholder="https://..."
                      />
                    </div>

                    {/* Link URL */}
                    <div className="space-y-2">
                      <Label>Link URL</Label>
                      <Input
                        value={formData.link_url}
                        onChange={(e) => setFormData({ ...formData, link_url: e.target.value })}
                        placeholder="/collections or https://..."
                      />
                      <p className="text-xs text-muted-foreground">
                        Internal (/path) or external (https://) link
                      </p>
                    </div>

                    {/* CTA Button Text */}
                    <div className="space-y-2">
                      <Label>CTA Button Text</Label>
                      <Input
                        value={formData.link_text}
                        onChange={(e) => setFormData({ ...formData, link_text: e.target.value })}
                        placeholder="e.g., Learn More, Mint Now, Explore"
                      />
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Stat 1 Label</Label>
                        <Input
                          value={formData.stat1_label}
                          onChange={(e) => setFormData({ ...formData, stat1_label: e.target.value })}
                          placeholder="e.g., Total Prizes"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Stat 1 Value</Label>
                        <Input
                          value={formData.stat1_value}
                          onChange={(e) => setFormData({ ...formData, stat1_value: e.target.value })}
                          placeholder="e.g., 10,000 G"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Stat 2 Label</Label>
                        <Input
                          value={formData.stat2_label}
                          onChange={(e) => setFormData({ ...formData, stat2_label: e.target.value })}
                          placeholder="e.g., Participants"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Stat 2 Value</Label>
                        <Input
                          value={formData.stat2_value}
                          onChange={(e) => setFormData({ ...formData, stat2_value: e.target.value })}
                          placeholder="e.g., 500+"
                        />
                      </div>
                    </div>

                    {/* Scheduling */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Start Date (optional)</Label>
                        <Input
                          type="datetime-local"
                          value={formData.start_date}
                          onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>End Date (optional)</Label>
                        <Input
                          type="datetime-local"
                          value={formData.end_date}
                          onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                        />
                      </div>
                    </div>

                    {/* Active Toggle */}
                    <div className="flex items-center space-x-2">
                      <Switch
                        checked={formData.is_active}
                        onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                      />
                      <Label>Active (show on homepage)</Label>
                    </div>
                  </div>
                </ScrollArea>

                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleSave} disabled={saving}>
                    {saving ? 'Saving...' : editingSlide ? 'Update' : 'Create'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {slides.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <ImageIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No hero slides yet. Create your first slide!</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[60px]">Order</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Schedule</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {slides.map((slide, index) => (
                <TableRow key={slide.id}>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleMovePriority(slide, 'up')}
                        disabled={index === 0}
                      >
                        <ChevronUp className="h-4 w-4" />
                      </Button>
                      <span className="font-mono text-sm">{slide.priority}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleMovePriority(slide, 'down')}
                        disabled={index === slides.length - 1}
                      >
                        <ChevronDown className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={getSlideTypeColor(slide.slide_type)}>
                      {slide.slide_type}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {slide.image_url && (
                        <img 
                          src={slide.image_url} 
                          alt="" 
                          className="w-8 h-8 rounded object-cover"
                        />
                      )}
                      <div>
                        <p className="font-medium">{slide.title || 'Untitled'}</p>
                        {slide.subtitle && (
                          <p className="text-xs text-muted-foreground">{slide.subtitle}</p>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleToggleActive(slide)}
                    >
                      {slide.is_active ? (
                        <Eye className="h-4 w-4 text-green-600" />
                      ) : (
                        <EyeOff className="h-4 w-4 text-muted-foreground" />
                      )}
                    </Button>
                  </TableCell>
                  <TableCell>
                    {slide.start_date || slide.end_date ? (
                      <div className="text-xs text-muted-foreground">
                        {slide.start_date && <div>From: {new Date(slide.start_date).toLocaleDateString()}</div>}
                        {slide.end_date && <div>To: {new Date(slide.end_date).toLocaleDateString()}</div>}
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">Always</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      {slide.link_url && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => window.open(slide.link_url, '_blank')}
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditDialog(slide)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(slide.id)}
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
    </Card>
  );
}
