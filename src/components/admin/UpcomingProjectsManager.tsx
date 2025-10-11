import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Plus, Edit, Trash2, Calendar, Users, Loader2, Search } from 'lucide-react';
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
  mint_price: number;
  currency: string;
  category?: string;
  featured: boolean;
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
  is_live: boolean;
  featured: boolean;
}

export function UpcomingProjectsManager() {
  const [projects, setProjects] = useState<UpcomingProject[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingProject, setEditingProject] = useState<UpcomingProject | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [userContracts, setUserContracts] = useState<any[]>([]);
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
    is_live: false,
    featured: false,
  });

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
      setProjects(data || []);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!address || !canManageUpcoming) return;

    setIsSubmitting(true);
    try {
      const projectData = {
        ...formData,
        total_supply: parseInt(formData.total_supply),
        mint_price: parseFloat(formData.mint_price),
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
      is_live: false,
      featured: false,
    });
    setEditingProject(null);
  };

  const openEditDialog = (project: UpcomingProject) => {
    setEditingProject(project);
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
      is_live: project.is_live,
      featured: project.featured,
    });
    setIsDialogOpen(true);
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Upcoming Projects Manager</h2>
          <p className="text-muted-foreground">Manage upcoming NFT projects and collections</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={resetForm}>
              <Plus className="w-4 h-4 mr-2" />
              Add Project
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {editingProject ? 'Edit Project' : 'Add New Project'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Title *</Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="category">Category</Label>
                  <Input
                    id="category"
                    value={formData.category}
                    onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="image_url">Image URL</Label>
                <Input
                  id="image_url"
                  type="url"
                  value={formData.image_url}
                  onChange={(e) => setFormData(prev => ({ ...prev, image_url: e.target.value }))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="contract_search">Search Contract Address</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="contract_search"
                    placeholder="Search by contract address or name..."
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      searchContracts(e.target.value);
                    }}
                    className="pl-9"
                  />
                </div>
                {searchTerm.length > 2 && userContracts.length > 0 && (
                  <div className="max-h-60 overflow-y-auto border rounded-md mt-2">
                    {userContracts.map((contract: any) => (
                      <div
                        key={contract.id}
                        className="p-3 hover:bg-muted cursor-pointer border-b last:border-0"
                        onClick={() => {
                          setFormData(prev => ({
                            ...prev,
                            contract_address: contract.contract_address,
                            title: contract.contract_name,
                            total_supply: contract.max_supply.toString(),
                            mint_price: contract.mint_price.toString(),
                          }));
                          setSearchTerm(contract.contract_name);
                          setUserContracts([]);
                        }}
                      >
                        <div className="font-medium">{contract.contract_name}</div>
                        <div className="text-xs text-muted-foreground font-mono">
                          {contract.contract_address}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          By: {contract.users?.display_name || 'Unknown'} • Supply: {contract.max_supply}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="contract_address">Contract Address (manual entry)</Label>
                <Input
                  id="contract_address"
                  placeholder="0x..."
                  value={formData.contract_address}
                  onChange={(e) => setFormData(prev => ({ ...prev, contract_address: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="mint_date">Mint Date</Label>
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
                  <Label htmlFor="is_live">Live</Label>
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

              <div className="flex justify-end gap-3 pt-4">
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
                    editingProject ? 'Update Project' : 'Create Project'
                  )}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="flex justify-center p-8">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((project) => (
            <Card key={project.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <CardTitle className="text-lg">{project.title}</CardTitle>
                  <div className="flex gap-2">
                    {project.featured && <Badge variant="secondary">Featured</Badge>}
                    {project.is_live && <Badge variant="default">Live</Badge>}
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
                  {project.description}
                </p>

                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    {project.mint_date ? new Date(project.mint_date).toLocaleDateString() : 'TBA'}
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    {project.total_supply.toLocaleString()} total supply
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {project.followers} followers • {project.mint_price} {project.currency}
                  </div>
                  {project.contract_address && (
                    <div className="text-xs text-muted-foreground font-mono">
                      Contract: {project.contract_address.slice(0, 6)}...{project.contract_address.slice(-4)}
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2">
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
    </div>
  );
}