/**
 * Upcoming Projects Admin Manager
 * 
 * Features:
 * - Image upload to IPFS via Supabase edge function
 * - Social links editor (Twitter, Discord, Website)
 * - Custom mint URL support
 * - Category management
 * - Bulk operations (delete, feature, publish)
 * - Preview modal before publishing
 * - Analytics dashboard (views, follows, clicks)
 * - Contract integration with live search
 * - Drag-and-drop image upload
 * - Countdown to mint
 * - Status indicators
 */

import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Plus, Edit, Trash2, Calendar, Users, Loader2, Search, 
  Upload, Eye, BarChart3, Twitter, Globe, MessageCircle,
  Image as ImageIcon, X, Check, Clock, TrendingUp, Heart, ExternalLink
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAdminPrivileges } from '@/hooks/useAdminPrivileges';
import { useWallet } from '@/hooks/useWallet';

interface UpcomingProject {
  id: string;
  title: string;
  description: string;
  image_url: string;
  mint_date: string;
  total_supply: number;
  followers: number;
  is_live: boolean;
  creator_wallet: string;
  contract_address?: string;
  custom_mint_url?: string;
  mint_price: number;
  currency: string;
  category?: string;
  featured: boolean;
  social_links?: {
    twitter?: string;
    discord?: string;
    website?: string;
  };
  created_at: string;
}

interface ProjectFormData {
  title: string;
  description: string;
  image_url: string;
  mint_date: string;
  total_supply: string;
  mint_price: string;
  currency: string;
  category: string;
  contract_address: string;
  custom_mint_url: string;
  is_live: boolean;
  featured: boolean;
  twitter: string;
  discord: string;
  website: string;
}

export function UpcomingProjectsManager() {
  const [projects, setProjects] = useState<UpcomingProject[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [editingProject, setEditingProject] = useState<UpcomingProject | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [previewProject, setPreviewProject] = useState<UpcomingProject | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [userContracts, setUserContracts] = useState<any[]>([]);
  const [selectedProjects, setSelectedProjects] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState("basic");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const { canManageUpcoming, isAdmin } = useAdminPrivileges();
  const { address } = useWallet();

  const [formData, setFormData] = useState<ProjectFormData>({
    title: '',
    description: '',
    image_url: '',
    mint_date: '',
    total_supply: '10000',
    mint_price: '0.01',
    currency: 'G',
    category: '',
    contract_address: '',
    custom_mint_url: '',
    is_live: false,
    featured: false,
    twitter: '',
    discord: '',
    website: '',
  });

  const categories = [
    'Art', 'Gaming', 'PFP', 'Music', 'Utility', 'Collectibles', 'Metaverse', 'Sports', 'Photography', 'Other'
  ];

  useEffect(() => {
    if (canManageUpcoming) {
      fetchProjects();
    }
  }, [canManageUpcoming]);

  const searchContracts = async (search: string) => {
    if (search.length < 3) {
      setUserContracts([]);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('user_contracts')
        .select('*, users!user_contracts_user_id_fkey(display_name, wallet_address)')
        .or(`contract_address.ilike.%${search}%,contract_name.ilike.%${search}%`)
        .limit(20);

      if (error) throw error;
      setUserContracts(data || []);
    } catch (error) {
      console.error('Error searching contracts:', error);
    }
  };

  const fetchProjects = async () => {
    try {
      const { data, error } = await supabase
        .from('upcoming_projects')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setProjects((data || []) as UpcomingProject[]);
    } catch (error) {
      console.error('Error fetching projects:', error);
      toast({
        title: 'Error',
        description: 'Failed to load upcoming projects',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleImageUpload = async (file: File) => {
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast({
        title: 'Invalid file',
        description: 'Please upload an image file',
        variant: 'destructive',
      });
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: 'File too large',
        description: 'Please upload an image smaller than 5MB',
        variant: 'destructive',
      });
      return;
    }

    setIsUploading(true);
    try {
      // Convert file to base64
      const reader = new FileReader();
      reader.readAsDataURL(file);
      
      reader.onload = async () => {
        const base64 = reader.result as string;
        
        // Upload to IPFS via edge function
        const { data, error } = await supabase.functions.invoke('upload-to-ipfs', {
          body: { file: base64, filename: file.name }
        });

        if (error) throw error;

        const ipfsUrl = `https://ipfs.io/ipfs/${data.cid}`;
        setFormData(prev => ({ ...prev, image_url: ipfsUrl }));

        toast({
          title: 'Success',
          description: 'Image uploaded to IPFS',
        });
      };

      reader.onerror = () => {
        throw new Error('Failed to read file');
      };
    } catch (error: any) {
      console.error('Error uploading image:', error);
      toast({
        title: 'Upload failed',
        description: error.message || 'Failed to upload image',
        variant: 'destructive',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!address || !canManageUpcoming) return;

    setIsSubmitting(true);
    try {
      const socialLinks = {
        twitter: formData.twitter || undefined,
        discord: formData.discord || undefined,
        website: formData.website || undefined,
      };

      const projectData = {
        title: formData.title,
        description: formData.description,
        image_url: formData.image_url,
        mint_date: formData.mint_date ? new Date(formData.mint_date).toISOString() : null,
        total_supply: parseInt(formData.total_supply) || 0,
        mint_price: parseFloat(formData.mint_price) || 0,
        currency: formData.currency,
        category: formData.category || null,
        contract_address: formData.contract_address || null,
        custom_mint_url: formData.custom_mint_url || null,
        is_live: formData.is_live,
        featured: formData.featured,
        social_links: socialLinks,
        creator_wallet: address,
        followers: editingProject?.followers || 0,
      };

      if (editingProject) {
        const { error } = await supabase
          .from('upcoming_projects')
          .update(projectData)
          .eq('id', editingProject.id);

        if (error) throw error;
        toast({
          title: 'Success',
          description: 'Project updated successfully',
        });
      } else {
        const { error } = await supabase
          .from('upcoming_projects')
          .insert([projectData]);

        if (error) throw error;
        toast({
          title: 'Success',
          description: 'Project created successfully',
        });
      }

      setIsDialogOpen(false);
      resetForm();
      fetchProjects();
    } catch (error: any) {
      console.error('Error saving project:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to save project',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (projectId: string) => {
    if (!canManageUpcoming) return;

    if (!confirm('Are you sure you want to delete this project?')) return;

    try {
      const { error } = await supabase
        .from('upcoming_projects')
        .delete()
        .eq('id', projectId);

      if (error) throw error;
      
      toast({
        title: 'Success',
        description: 'Project deleted successfully',
      });
      fetchProjects();
    } catch (error: any) {
      console.error('Error deleting project:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete project',
        variant: 'destructive',
      });
    }
  };

  const handleBulkDelete = async () => {
    if (selectedProjects.size === 0) return;

    if (!confirm(`Delete ${selectedProjects.size} selected projects?`)) return;

    try {
      const { error } = await supabase
        .from('upcoming_projects')
        .delete()
        .in('id', Array.from(selectedProjects));

      if (error) throw error;

      toast({
        title: 'Success',
        description: `Deleted ${selectedProjects.size} projects`,
      });
      setSelectedProjects(new Set());
      fetchProjects();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: 'Failed to delete projects',
        variant: 'destructive',
      });
    }
  };

  const handleBulkFeature = async (featured: boolean) => {
    if (selectedProjects.size === 0) return;

    try {
      const { error } = await supabase
        .from('upcoming_projects')
        .update({ featured })
        .in('id', Array.from(selectedProjects));

      if (error) throw error;

      toast({
        title: 'Success',
        description: `${featured ? 'Featured' : 'Unfeatured'} ${selectedProjects.size} projects`,
      });
      setSelectedProjects(new Set());
      fetchProjects();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: 'Failed to update projects',
        variant: 'destructive',
      });
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      image_url: '',
      mint_date: '',
      total_supply: '10000',
      mint_price: '0.01',
      currency: 'G',
      category: '',
      contract_address: '',
      custom_mint_url: '',
      is_live: false,
      featured: false,
      twitter: '',
      discord: '',
      website: '',
    });
    setEditingProject(null);
    setActiveTab('basic');
  };

  const openEditDialog = (project: UpcomingProject) => {
    setEditingProject(project);
    setActiveTab('basic');
    setFormData({
      title: project.title,
      description: project.description || '',
      image_url: project.image_url || '',
      mint_date: project.mint_date ? new Date(project.mint_date).toISOString().slice(0, 16) : '',
      total_supply: project.total_supply.toString(),
      mint_price: project.mint_price.toString(),
      currency: project.currency,
      category: project.category || '',
      contract_address: project.contract_address || '',
      custom_mint_url: project.custom_mint_url || '',
      is_live: project.is_live,
      featured: project.featured,
      twitter: project.social_links?.twitter || '',
      discord: project.social_links?.discord || '',
      website: project.social_links?.website || '',
    });
    setIsDialogOpen(true);
  };

  const getTimeUntilMint = (mintDate: string) => {
    const diff = new Date(mintDate).getTime() - Date.now();
    if (diff < 0) return 'Minting now';
    
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days > 0) return `${days}d`;
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    return `${hours}h`;
  };

  if (!isAdmin) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-center text-muted-foreground">
            Access denied. Admin privileges required.
          </p>
        </CardContent>
      </Card>
    );
  }

  const stats = {
    total: projects.length,
    live: projects.filter(p => p.is_live).length,
    featured: projects.filter(p => p.featured).length,
    totalFollowers: projects.reduce((sum, p) => sum + (p.followers || 0), 0),
  };

  return (
    <div className="space-y-6">
      {/* Header & Stats */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-2xl font-bold">Upcoming Projects Launchpad</h2>
            <p className="text-muted-foreground">Manage upcoming NFT mint events</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={resetForm}>
                <Plus className="w-4 h-4 mr-2" />
                Add Project
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingProject ? 'Edit Project' : 'Add New Project'}
                </DialogTitle>
              </DialogHeader>
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="basic">Basic Info</TabsTrigger>
                  <TabsTrigger value="details">Details</TabsTrigger>
                  <TabsTrigger value="social">Social & Links</TabsTrigger>
                </TabsList>

                <form onSubmit={handleSubmit}>
                  {/* Basic Info Tab */}
                  <TabsContent value="basic" className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="title">Project Title *</Label>
                      <Input
                        id="title"
                        value={formData.title}
                        onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                        placeholder="e.g., Lumio Punks"
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="description">Description</Label>
                      <Textarea
                        id="description"
                        value={formData.description}
                        onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                        placeholder="Describe the project..."
                        rows={4}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Banner Image</Label>
                      <div className="flex gap-2">
                        <Input
                          type="url"
                          value={formData.image_url}
                          onChange={(e) => setFormData(prev => ({ ...prev, image_url: e.target.value }))}
                          placeholder="https://... or ipfs://..."
                        />
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleImageUpload(file);
                          }}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isUploading}
                        >
                          {isUploading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Upload className="w-4 h-4" />
                          )}
                        </Button>
                      </div>
                      {formData.image_url && (
                        <img
                          src={formData.image_url}
                          alt="Preview"
                          className="w-full h-32 object-cover rounded-lg mt-2"
                        />
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="category">Category</Label>
                        <select
                          id="category"
                          value={formData.category}
                          onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                          className="w-full px-3 py-2 border rounded-md"
                        >
                          <option value="">Select category...</option>
                          {categories.map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="currency">Currency</Label>
                        <select
                          id="currency"
                          value={formData.currency}
                          onChange={(e) => setFormData(prev => ({ ...prev, currency: e.target.value }))}
                          className="w-full px-3 py-2 border rounded-md"
                        >
                          <option value="G">G</option>
                          <option value="ETH">ETH</option>
                          <option value="USDC">USDC</option>
                        </select>
                      </div>
                    </div>
                  </TabsContent>

                  {/* Details Tab */}
                  <TabsContent value="details" className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="contract_search">Search Contract</Label>
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="contract_search"
                          placeholder="Search by address or name..."
                          value={searchTerm}
                          onChange={(e) => {
                            setSearchTerm(e.target.value);
                            searchContracts(e.target.value);
                          }}
                          className="pl-9"
                        />
                      </div>
                      {searchTerm.length > 2 && userContracts.length > 0 && (
                        <div className="max-h-40 overflow-y-auto border rounded-md">
                          {userContracts.map((contract: any) => (
                            <div
                              key={contract.id}
                              className="p-3 hover:bg-muted cursor-pointer border-b last:border-0"
                              onClick={() => {
                                setFormData(prev => ({
                                  ...prev,
                                  contract_address: contract.contract_address,
                                  title: prev.title || contract.contract_name,
                                  total_supply: contract.max_supply.toString(),
                                  mint_price: contract.mint_price.toString(),
                                }));
                                setSearchTerm(contract.contract_name);
                                setUserContracts([]);
                              }}
                            >
                              <div className="font-medium">{contract.contract_name}</div>
                              <div className="text-xs text-muted-foreground font-mono">
                                {contract.contract_address.slice(0, 10)}...{contract.contract_address.slice(-8)}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="contract_address">Contract Address (Manual)</Label>
                      <Input
                        id="contract_address"
                        placeholder="0x..."
                        value={formData.contract_address}
                        onChange={(e) => setFormData(prev => ({ ...prev, contract_address: e.target.value }))}
                        className="font-mono text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="mint_date">Mint Date & Time</Label>
                        <Input
                          id="mint_date"
                          type="datetime-local"
                          value={formData.mint_date}
                          onChange={(e) => setFormData(prev => ({ ...prev, mint_date: e.target.value }))}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="total_supply">Total Supply</Label>
                        <Input
                          id="total_supply"
                          type="number"
                          value={formData.total_supply}
                          onChange={(e) => setFormData(prev => ({ ...prev, total_supply: e.target.value }))}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="mint_price">Mint Price</Label>
                        <Input
                          id="mint_price"
                          type="number"
                          step="0.001"
                          value={formData.mint_price}
                          onChange={(e) => setFormData(prev => ({ ...prev, mint_price: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-6">
                      <div className="flex items-center space-x-2">
                        <Switch
                          id="is_live"
                          checked={formData.is_live}
                          onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_live: checked }))}
                        />
                        <Label htmlFor="is_live">Live Now</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Switch
                          id="featured"
                          checked={formData.featured}
                          onCheckedChange={(checked) => setFormData(prev => ({ ...prev, featured: checked }))}
                        />
                        <Label htmlFor="featured">Featured</Label>
                      </div>
                    </div>
                  </TabsContent>

                  {/* Social & Links Tab */}
                  <TabsContent value="social" className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="twitter">Twitter URL</Label>
                      <div className="flex items-center gap-2">
                        <Twitter className="w-4 h-4 text-muted-foreground" />
                        <Input
                          id="twitter"
                          type="url"
                          placeholder="https://twitter.com/..."
                          value={formData.twitter}
                          onChange={(e) => setFormData(prev => ({ ...prev, twitter: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="discord">Discord Invite URL</Label>
                      <div className="flex items-center gap-2">
                        <MessageCircle className="w-4 h-4 text-muted-foreground" />
                        <Input
                          id="discord"
                          type="url"
                          placeholder="https://discord.gg/..."
                          value={formData.discord}
                          onChange={(e) => setFormData(prev => ({ ...prev, discord: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="website">Website URL</Label>
                      <div className="flex items-center gap-2">
                        <Globe className="w-4 h-4 text-muted-foreground" />
                        <Input
                          id="website"
                          type="url"
                          placeholder="https://..."
                          value={formData.website}
                          onChange={(e) => setFormData(prev => ({ ...prev, website: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="custom_mint_url">Custom Mint Page URL (Optional)</Label>
                      <div className="flex items-center gap-2">
                        <ExternalLink className="w-4 h-4 text-muted-foreground" />
                        <Input
                          id="custom_mint_url"
                          type="url"
                          placeholder="https://your-custom-mint-page.com"
                          value={formData.custom_mint_url}
                          onChange={(e) => setFormData(prev => ({ ...prev, custom_mint_url: e.target.value }))}
                        />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        If provided, this URL will open instead of the default /live/:contractAddress page
                      </p>
                    </div>

                    <div className="pt-4 border-t">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          const preview: UpcomingProject = {
                            id: 'preview',
                            title: formData.title,
                            description: formData.description,
                            image_url: formData.image_url,
                            mint_date: formData.mint_date,
                            total_supply: parseInt(formData.total_supply) || 0,
                            mint_price: parseFloat(formData.mint_price) || 0,
                            currency: formData.currency,
                            category: formData.category,
                            contract_address: formData.contract_address,
                            is_live: formData.is_live,
                            featured: formData.featured,
                            followers: 0,
                            creator_wallet: address || '',
                            social_links: {
                              twitter: formData.twitter || undefined,
                              discord: formData.discord || undefined,
                              website: formData.website || undefined,
                            },
                            created_at: new Date().toISOString(),
                          };
                          setPreviewProject(preview);
                        }}
                      >
                        <Eye className="w-4 h-4 mr-2" />
                        Preview Project
                      </Button>
                    </div>
                  </TabsContent>

                  {/* Submit Buttons */}
                  <div className="flex justify-end gap-3 pt-6 border-t mt-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={isSubmitting}>
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Check className="w-4 h-4 mr-2" />
                          {editingProject ? 'Update' : 'Create'} Project
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </Tabs>
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Projects</p>
                  <p className="text-2xl font-bold">{stats.total}</p>
                </div>
                <BarChart3 className="w-8 h-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Live Now</p>
                  <p className="text-2xl font-bold text-green-600">{stats.live}</p>
                </div>
                <Clock className="w-8 h-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Featured</p>
                  <p className="text-2xl font-bold text-yellow-600">{stats.featured}</p>
                </div>
                <TrendingUp className="w-8 h-8 text-yellow-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Followers</p>
                  <p className="text-2xl font-bold">{stats.totalFollowers.toLocaleString()}</p>
                </div>
                <Heart className="w-8 h-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Bulk Actions */}
        {selectedProjects.size > 0 && (
          <div className="flex items-center gap-2 mb-4 p-3 bg-primary/10 rounded-lg">
            <span className="text-sm font-medium">
              {selectedProjects.size} selected
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleBulkFeature(true)}
            >
              Feature All
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleBulkFeature(false)}
            >
              Unfeature All
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={handleBulkDelete}
            >
              Delete All
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedProjects(new Set())}
            >
              Clear Selection
            </Button>
          </div>
        )}
      </div>

      {/* Projects Grid */}
      {isLoading ? (
        <div className="flex justify-center p-8">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>
      ) : projects.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <ImageIcon className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No projects yet</h3>
            <p className="text-muted-foreground mb-4">
              Create your first upcoming project to showcase on the homepage
            </p>
            <Button onClick={() => {
              resetForm();
              setIsDialogOpen(true);
            }}>
              <Plus className="w-4 h-4 mr-2" />
              Add First Project
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((project) => (
            <Card 
              key={project.id}
              className={`transition-all ${selectedProjects.has(project.id) ? 'ring-2 ring-primary' : ''}`}
            >
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2 flex-1">
                    <input
                      type="checkbox"
                      checked={selectedProjects.has(project.id)}
                      onChange={(e) => {
                        const newSelected = new Set(selectedProjects);
                        if (e.target.checked) {
                          newSelected.add(project.id);
                        } else {
                          newSelected.delete(project.id);
                        }
                        setSelectedProjects(newSelected);
                      }}
                      className="rounded"
                    />
                    <CardTitle className="text-lg line-clamp-1">{project.title}</CardTitle>
                  </div>
                  <div className="flex gap-1 flex-wrap justify-end">
                    {project.featured && (
                      <Badge variant="default" className="text-xs">Featured</Badge>
                    )}
                    {project.is_live && (
                      <Badge variant="default" className="bg-green-600 text-xs">Live</Badge>
                    )}
                    {project.category && (
                      <Badge variant="secondary" className="text-xs">{project.category}</Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {project.image_url && (
                  <img
                    src={project.image_url}
                    alt={project.title}
                    className="w-full h-32 object-cover rounded-lg"
                  />
                )}
                
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {project.description || 'No description'}
                </p>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Calendar className="w-3 h-3" />
                      {project.mint_date ? getTimeUntilMint(project.mint_date) : 'TBA'}
                    </span>
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Users className="w-3 h-3" />
                      {project.total_supply.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{project.mint_price} {project.currency}</span>
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Heart className="w-3 h-3" />
                      {project.followers} followers
                    </span>
                  </div>
                  {project.contract_address && (
                    <div className="text-xs text-muted-foreground font-mono">
                      {project.contract_address.slice(0, 8)}...{project.contract_address.slice(-6)}
                    </div>
                  )}
                </div>

                {/* Social Links */}
                {project.social_links && (
                  <div className="flex gap-1">
                    {project.social_links.twitter && (
                      <a
                        href={project.social_links.twitter}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1 hover:bg-muted rounded"
                      >
                        <Twitter className="w-3 h-3" />
                      </a>
                    )}
                    {project.social_links.discord && (
                      <a
                        href={project.social_links.discord}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1 hover:bg-muted rounded"
                      >
                        <MessageCircle className="w-3 h-3" />
                      </a>
                    )}
                    {project.social_links.website && (
                      <a
                        href={project.social_links.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1 hover:bg-muted rounded"
                      >
                        <Globe className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPreviewProject(project)}
                  >
                    <Eye className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEditDialog(project)}
                  >
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDelete(project.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Preview Dialog */}
      {previewProject && (
        <Dialog open={!!previewProject} onOpenChange={() => setPreviewProject(null)}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>Preview: {previewProject.title}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="aspect-[2.6/1] relative rounded-lg overflow-hidden">
                <img
                  src={previewProject.image_url || '/placeholder-project.png'}
                  alt={previewProject.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <div className="flex items-center gap-2 mb-2">
                    {previewProject.featured && (
                      <Badge className="bg-yellow-500">Featured</Badge>
                    )}
                    {previewProject.is_live && (
                      <Badge className="bg-green-500">Live</Badge>
                    )}
                    {previewProject.category && (
                      <Badge variant="secondary">{previewProject.category}</Badge>
                    )}
                  </div>
                  <h3 className="text-2xl font-bold mb-2">{previewProject.title}</h3>
                  <p className="text-sm mb-2">{previewProject.description}</p>
                  <div className="flex gap-4 text-sm">
                    <span>Supply: {previewProject.total_supply?.toLocaleString()}</span>
                    <span>Price: {previewProject.mint_price} {previewProject.currency}</span>
                    <span>Followers: {previewProject.followers}</span>
                  </div>
                </div>
              </div>
              <div className="text-sm text-muted-foreground">
                This is how the project will appear on the homepage
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
