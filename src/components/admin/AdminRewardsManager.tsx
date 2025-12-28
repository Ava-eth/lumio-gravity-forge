import { useState, useEffect } from 'react';
import { 
  Plus, 
  Pencil, 
  Trash2, 
  GripVertical, 
  Settings, 
  Gift,
  ChevronDown,
  ChevronRight,
  LayoutDashboard,
  Loader2,
  Eye,
  EyeOff,
  Gamepad2,
  BarChart3,
  RotateCcw,
  AlertTriangle
} from 'lucide-react';
import NFTCollectionSelector from './NFTCollectionSelector';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { useToast } from '@/hooks/use-toast';
import { useDiscordRoles, discordColorToHex } from '@/hooks/useDiscordRoles';
import { cn } from '@/lib/utils';
import {
  useAdminRewardSections,
  useCreateSection,
  useUpdateSection,
  useDeleteSection,
  useAdminSectionCards,
  useCreateCard,
  useUpdateCard,
  useDeleteCard,
  useAdminLumioDollConfig,
  useUpdateLumioDollLayer,
  useClaimStats,
  useResetCardClaims,
  CreateSectionParams,
  UpdateSectionParams,
  CreateCardParams,
  UpdateCardParams,
  LumioDollLayer,
} from '@/hooks/useRewardsAdmin';
import { RewardSection, RewardCard } from '@/hooks/useRewards';

// Icon options for sections
const ICON_OPTIONS = [
  'Gift', 'ShoppingBag', 'Crown', 'Users', 'Gamepad2', 'Ticket', 'Handshake', 
  'Sparkles', 'Star', 'Trophy', 'Medal', 'Zap', 'Heart', 'Shield', 'Gem',
  'LayoutDashboard', 'Package', 'Coins', 'Wallet', 'Award'
];

// Requirement type labels
const REQUIREMENT_LABELS: Record<string, string> = {
  'none': 'No Requirement',
  'discord_connected': 'Discord Connected',
  'discord_role': 'Discord Role',
  'nft_holder': 'NFT Holder',
  'badge_holder': 'Badge Holder',
  'wallet_activity': 'Wallet Activity',
  'galxe_passport': 'Galxe Passport',
};

// Interval type labels
const INTERVAL_LABELS: Record<string, string> = {
  'once': 'One Time Only',
  'hourly': 'Hourly',
  'daily': 'Daily',
  'weekly': 'Weekly',
  'monthly': 'Monthly',
};

// Discord Role Selector Component
function DiscordRoleSelector({ 
  value, 
  onChange 
}: { 
  value: string; 
  onChange: (roleId: string, roleName: string) => void;
}) {
  const { data: roles, isLoading, error } = useDiscordRoles();

  if (isLoading) {
    return (
      <div className="space-y-2 p-4 border rounded-lg bg-muted/50">
        <Label>Discord Role</Label>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span className="text-sm">Loading Discord roles...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-2 p-4 border rounded-lg bg-muted/50">
        <Label>Discord Role</Label>
        <p className="text-sm text-destructive">Failed to load Discord roles. Please try again.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2 p-4 border rounded-lg bg-muted/50">
      <Label>Discord Role</Label>
      <Select
        value={value}
        onValueChange={(roleId) => {
          const role = roles?.find(r => r.id === roleId);
          if (role) {
            onChange(role.id, role.name);
          }
        }}
      >
        <SelectTrigger>
          <SelectValue placeholder="Select a Discord role" />
        </SelectTrigger>
        <SelectContent>
          {roles?.map((role) => (
            <SelectItem key={role.id} value={role.id}>
              <div className="flex items-center gap-2">
                <div 
                  className="w-3 h-3 rounded-full" 
                  style={{ backgroundColor: discordColorToHex(role.color) }}
                />
                <span>{role.name}</span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {value && roles?.find(r => r.id === value) && (
        <p className="text-xs text-muted-foreground">
          Role ID: {value}
        </p>
      )}
    </div>
  );
}

export function AdminRewardsManager() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('sections');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  
  // Section dialog state
  const [sectionDialogOpen, setSectionDialogOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<RewardSection | null>(null);
  
  // Card dialog state
  const [cardDialogOpen, setCardDialogOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<RewardCard | null>(null);
  const [cardSectionId, setCardSectionId] = useState<string | null>(null);

  // Queries
  const { data: sections, isLoading: sectionsLoading } = useAdminRewardSections();
  const { data: selectedSectionCards, isLoading: cardsLoading } = useAdminSectionCards(selectedSectionId);
  const { data: dollConfig, isLoading: dollLoading } = useAdminLumioDollConfig();
  const { data: claimStats, isLoading: statsLoading } = useClaimStats();

  // Mutations
  const createSection = useCreateSection();
  const updateSection = useUpdateSection();
  const deleteSection = useDeleteSection();
  const createCard = useCreateCard();
  const updateCard = useUpdateCard();
  const deleteCard = useDeleteCard();
  const updateDollLayer = useUpdateLumioDollLayer();

  // Section handlers
  const handleSaveSection = async (formData: CreateSectionParams | UpdateSectionParams) => {
    try {
      if (editingSection) {
        await updateSection.mutateAsync({ id: editingSection.id, params: formData as UpdateSectionParams });
        toast({ title: 'Section updated successfully' });
      } else {
        await createSection.mutateAsync(formData as CreateSectionParams);
        toast({ title: 'Section created successfully' });
      }
      setSectionDialogOpen(false);
      setEditingSection(null);
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const handleDeleteSection = async (id: string) => {
    if (!confirm('Are you sure you want to delete this section?')) return;
    try {
      await deleteSection.mutateAsync(id);
      toast({ title: 'Section deleted' });
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  // Card handlers
  const handleSaveCard = async (formData: CreateCardParams | UpdateCardParams) => {
    try {
      if (editingCard) {
        await updateCard.mutateAsync({ id: editingCard.id, params: formData as UpdateCardParams });
        toast({ title: 'Reward card updated successfully' });
      } else {
        await createCard.mutateAsync(formData as CreateCardParams);
        toast({ title: 'Reward card created successfully' });
      }
      setCardDialogOpen(false);
      setEditingCard(null);
      setCardSectionId(null);
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const handleDeleteCard = async (id: string) => {
    if (!confirm('Are you sure you want to delete this reward card?')) return;
    try {
      await deleteCard.mutateAsync(id);
      toast({ title: 'Reward card deleted' });
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  // Doll layer handler
  const handleUpdateDollLayer = async (layer: LumioDollLayer, updates: Partial<LumioDollLayer>) => {
    try {
      await updateDollLayer.mutateAsync({ id: layer.id, params: updates });
      toast({ title: 'Doll layer updated' });
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Gift className="w-6 h-6 text-lumio-primary" />
            Rewards Manager
          </h2>
          <p className="text-muted-foreground">Configure reward sections, cards, and the Lumio Doll game</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="sections" className="flex items-center gap-2">
            <LayoutDashboard className="w-4 h-4" />
            Sections
          </TabsTrigger>
          <TabsTrigger value="cards" className="flex items-center gap-2">
            <Gift className="w-4 h-4" />
            Reward Cards
          </TabsTrigger>
          <TabsTrigger value="doll" className="flex items-center gap-2">
            <Gamepad2 className="w-4 h-4" />
            Lumio Doll
          </TabsTrigger>
          <TabsTrigger value="stats" className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4" />
            Statistics
          </TabsTrigger>
        </TabsList>

        {/* SECTIONS TAB */}
        <TabsContent value="sections" className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-muted-foreground">
              Manage sidebar sections that appear on the Rewards page
            </p>
            <Button onClick={() => { setEditingSection(null); setSectionDialogOpen(true); }}>
              <Plus className="w-4 h-4 mr-2" />
              Add Section
            </Button>
          </div>

          {sectionsLoading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
            </div>
          ) : (
            <div className="space-y-2">
              {sections?.map((section) => (
                <Card key={section.id} className={cn(
                  "transition-all",
                  !section.is_active && "opacity-50"
                )}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <GripVertical className="w-5 h-5 text-muted-foreground cursor-grab" />
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{section.icon}</Badge>
                          <span className="font-medium">{section.title}</span>
                          {section.badge_text && (
                            <Badge className="bg-lumio-primary/20 text-lumio-primary text-xs">
                              {section.badge_text}
                            </Badge>
                          )}
                          {!section.is_active && (
                            <Badge variant="secondary" className="text-xs">
                              <EyeOff className="w-3 h-3 mr-1" />
                              Hidden
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground mr-4">
                          Order: {section.display_order}
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setSelectedSectionId(section.id);
                            setActiveTab('cards');
                          }}
                        >
                          View Cards
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => { setEditingSection(section); setSectionDialogOpen(true); }}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          onClick={() => handleDeleteSection(section.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                    {section.description && (
                      <p className="text-sm text-muted-foreground mt-2 ml-9">
                        {section.description}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* CARDS TAB */}
        <TabsContent value="cards" className="space-y-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <Select
                value={selectedSectionId || ''}
                onValueChange={setSelectedSectionId}
              >
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Select a section" />
                </SelectTrigger>
                <SelectContent>
                  {sections?.map((section) => (
                    <SelectItem key={section.id} value={section.id}>
                      {section.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button 
              onClick={() => { 
                setEditingCard(null); 
                setCardSectionId(selectedSectionId);
                setCardDialogOpen(true); 
              }}
              disabled={!selectedSectionId}
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Reward Card
            </Button>
          </div>

          {!selectedSectionId ? (
            <Card className="p-8 text-center text-muted-foreground">
              <Gift className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Select a section to view and manage its reward cards</p>
            </Card>
          ) : cardsLoading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {selectedSectionCards?.map((card) => (
                <Card key={card.id} className={cn(
                  "relative",
                  !card.is_active && "opacity-50"
                )}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg">{card.title}</CardTitle>
                      {!card.is_active && (
                        <Badge variant="secondary" className="text-xs">
                          <EyeOff className="w-3 h-3 mr-1" />
                          Hidden
                        </Badge>
                      )}
                    </div>
                    {card.description && (
                      <CardDescription>{card.description}</CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Badge className="bg-lumio-primary/20 text-lumio-primary">
                        +{card.lp_amount} LP
                      </Badge>
                      <Badge variant="outline">
                        {INTERVAL_LABELS[card.interval_type]}
                      </Badge>
                    </div>
                    
                    <div className="text-sm">
                      <span className="text-muted-foreground">Requirement: </span>
                      <span>{REQUIREMENT_LABELS[card.requirement_type]}</span>
                    </div>
                    
                    {card.requirement_type === 'discord_role' && card.requirement_value?.role_name && (
                      <div className="text-sm text-muted-foreground">
                        Role: {card.requirement_value.role_name}
                      </div>
                    )}
                    
                    {card.requirement_type === 'nft_holder' && card.requirement_value?.collection_address && (
                      <div className="text-sm text-muted-foreground font-mono text-xs">
                        {card.requirement_value.collection_address.slice(0, 10)}...
                      </div>
                    )}
                    
                    <div className="text-xs text-muted-foreground">
                      Claims: {card.total_claims} | LP Distributed: {card.total_lp_distributed}
                    </div>
                    
                    <div className="flex gap-2 pt-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        onClick={() => { 
                          setEditingCard(card); 
                          setCardSectionId(card.section_id);
                          setCardDialogOpen(true); 
                        }}
                      >
                        <Pencil className="w-4 h-4 mr-1" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-destructive"
                        onClick={() => handleDeleteCard(card.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              
              {selectedSectionCards?.length === 0 && (
                <Card className="col-span-full p-8 text-center text-muted-foreground">
                  <Gift className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No reward cards in this section yet</p>
                  <Button 
                    className="mt-4" 
                    variant="outline"
                    onClick={() => { 
                      setEditingCard(null); 
                      setCardSectionId(selectedSectionId);
                      setCardDialogOpen(true); 
                    }}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Create First Card
                  </Button>
                </Card>
              )}
            </div>
          )}
        </TabsContent>

        {/* LUMIO DOLL TAB */}
        <TabsContent value="doll" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Gamepad2 className="w-5 h-5 text-lumio-primary" />
                Lumio Doll Game Configuration
              </CardTitle>
              <CardDescription>
                Configure the Russian doll game layers - cost, success rate, and rewards
              </CardDescription>
            </CardHeader>
            <CardContent>
              {dollLoading ? (
                <div className="flex justify-center p-8">
                  <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Layer</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>LP Cost</TableHead>
                      <TableHead>Success Rate</TableHead>
                      <TableHead>Reward LP</TableHead>
                      <TableHead>Active</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dollConfig?.map((layer) => (
                      <DollLayerRow 
                        key={layer.id} 
                        layer={layer} 
                        onUpdate={handleUpdateDollLayer}
                      />
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* STATISTICS TAB */}
        <TabsContent value="stats" className="space-y-4">
          {statsLoading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-muted-foreground">Total Claims</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold">{claimStats?.totalClaims || 0}</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-muted-foreground">Total LP Distributed</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-lumio-primary">
                      {claimStats?.totalLPDistributed?.toLocaleString() || 0}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-muted-foreground">Active Cards</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold">{claimStats?.cardStats?.length || 0}</div>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Recent Claims</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Wallet</TableHead>
                        <TableHead>Reward</TableHead>
                        <TableHead>LP Awarded</TableHead>
                        <TableHead>Claimed At</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {claimStats?.recentClaims?.slice(0, 10).map((claim: any) => (
                        <TableRow key={claim.id}>
                          <TableCell className="font-mono text-xs">
                            {(claim.user_wallet ?? "").slice(0, 8)}...{(claim.user_wallet ?? "").slice(-6)}
                          </TableCell>
                          <TableCell>{claim.reward_cards?.title || 'Unknown'}</TableCell>
                          <TableCell>
                            <Badge className="bg-lumio-primary/20 text-lumio-primary">
                              +{claim.lp_awarded} LP
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {new Date(claim.claimed_at).toLocaleString()}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>
      </Tabs>

      {/* Section Dialog */}
      <SectionDialog
        open={sectionDialogOpen}
        onOpenChange={setSectionDialogOpen}
        section={editingSection}
        onSave={handleSaveSection}
        isLoading={createSection.isPending || updateSection.isPending}
      />

      {/* Card Dialog */}
      <CardDialog
        open={cardDialogOpen}
        onOpenChange={setCardDialogOpen}
        card={editingCard}
        sectionId={cardSectionId}
        sections={sections || []}
        onSave={handleSaveCard}
        isLoading={createCard.isPending || updateCard.isPending}
      />
    </div>
  );
}

// Section Dialog Component
function SectionDialog({
  open,
  onOpenChange,
  section,
  onSave,
  isLoading,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  section: RewardSection | null;
  onSave: (data: CreateSectionParams | UpdateSectionParams) => void;
  isLoading: boolean;
}) {
  const [formData, setFormData] = useState({
    slug: '',
    title: '',
    description: '',
    icon: 'Gift',
    badge_text: '',
    display_order: 0,
    is_active: true,
  });

  // Reset form when dialog opens/closes or section changes
  useEffect(() => {
    if (section) {
      setFormData({
        slug: section.slug,
        title: section.title,
        description: section.description || '',
        icon: section.icon,
        badge_text: section.badge_text || '',
        display_order: section.display_order,
        is_active: section.is_active,
      });
    } else {
      setFormData({
        slug: '',
        title: '',
        description: '',
        icon: 'Gift',
        badge_text: '',
        display_order: 0,
        is_active: true,
      });
    }
  }, [section, open]);

  const handleSubmit = () => {
    onSave(formData);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{section ? 'Edit Section' : 'Create Section'}</DialogTitle>
          <DialogDescription>
            {section ? 'Update the section details' : 'Add a new section to the Rewards page sidebar'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="LP Market"
              />
            </div>
            <div className="space-y-2">
              <Label>Slug (URL)</Label>
              <Input
                value={formData.slug}
                onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                placeholder="lp-market"
                disabled={!!section}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Claim bonuses and rewards..."
              rows={2}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Icon</Label>
              <Select
                value={formData.icon}
                onValueChange={(value) => setFormData({ ...formData, icon: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ICON_OPTIONS.map((icon) => (
                    <SelectItem key={icon} value={icon}>{icon}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Badge Text (optional)</Label>
              <Input
                value={formData.badge_text}
                onChange={(e) => setFormData({ ...formData, badge_text: e.target.value })}
                placeholder="New"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Display Order</Label>
              <Input
                type="number"
                value={formData.display_order}
                onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })}
              />
            </div>
            <div className="flex items-center gap-2 pt-6">
              <Switch
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
              <Label>Active</Label>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={isLoading || !formData.title}>
            {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {section ? 'Update' : 'Create'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Card Dialog Component
function CardDialog({
  open,
  onOpenChange,
  card,
  sectionId,
  sections,
  onSave,
  isLoading,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: RewardCard | null;
  sectionId: string | null;
  sections: RewardSection[];
  onSave: (data: CreateCardParams | UpdateCardParams) => void;
  isLoading: boolean;
}) {
  const { toast } = useToast();
  const resetClaims = useResetCardClaims();
  const [isResetting, setIsResetting] = useState(false);
  const [formData, setFormData] = useState<CreateCardParams & { is_featured?: boolean; gradient_from?: string; gradient_to?: string }>({
    section_id: '',
    title: '',
    description: '',
    image_url: '',
    lp_amount: 50,
    interval_type: 'daily',
    interval_value: 1,
    requirement_type: 'none',
    requirement_value: {},
    button_text: 'Claim',
    display_order: 0,
    is_featured: false,
    gradient_from: '#F97316',
    gradient_to: '#DC2626',
  });

  // Reset form when dialog opens/closes or card changes
  useEffect(() => {
    if (card) {
      setFormData({
        section_id: card.section_id,
        title: card.title,
        description: card.description || '',
        image_url: card.image_url || '',
        lp_amount: card.lp_amount,
        interval_type: card.interval_type,
        interval_value: card.interval_value,
        requirement_type: card.requirement_type,
        requirement_value: card.requirement_value || {},
        button_text: card.button_text,
        display_order: card.display_order,
        is_featured: (card as any).is_featured || false,
        gradient_from: (card as any).gradient_from || '#F97316',
        gradient_to: (card as any).gradient_to || '#DC2626',
      });
    } else {
      setFormData({
        section_id: sectionId || '',
        title: '',
        description: '',
        image_url: '',
        lp_amount: 50,
        interval_type: 'daily',
        interval_value: 1,
        requirement_type: 'none',
        requirement_value: {},
        button_text: 'Claim',
        display_order: 0,
        is_featured: false,
        gradient_from: '#F97316',
        gradient_to: '#DC2626',
      });
    }
  }, [card, sectionId, open]);

  const handleSubmit = () => {
    onSave(formData);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{card ? 'Edit Reward Card' : 'Create Reward Card'}</DialogTitle>
          <DialogDescription>
            Configure the reward card settings
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Section</Label>
              <Select
                value={formData.section_id}
                onValueChange={(value) => setFormData({ ...formData, section_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select section" />
                </SelectTrigger>
                <SelectContent>
                  {sections.map((section) => (
                    <SelectItem key={section.id} value={section.id}>{section.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Title</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Welcome NFT"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Bonus for holding the Welcome NFT..."
              rows={2}
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>LP Amount</Label>
              <Input
                type="number"
                value={formData.lp_amount}
                onChange={(e) => setFormData({ ...formData, lp_amount: parseInt(e.target.value) || 0 })}
              />
            </div>
            <div className="space-y-2">
              <Label>Interval Type</Label>
              <Select
                value={formData.interval_type}
                onValueChange={(value) => setFormData({ ...formData, interval_type: value as any })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(INTERVAL_LABELS).map(([key, label]) => (
                    <SelectItem key={key} value={key}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Interval Value</Label>
              <Input
                type="number"
                value={formData.interval_value}
                onChange={(e) => setFormData({ ...formData, interval_value: parseInt(e.target.value) || 1 })}
                disabled={formData.interval_type === 'once'}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Requirement Type</Label>
              <Select
                value={formData.requirement_type}
                onValueChange={(value) => setFormData({ ...formData, requirement_type: value as any, requirement_value: {} })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(REQUIREMENT_LABELS).map(([key, label]) => (
                    <SelectItem key={key} value={key}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Button Text</Label>
              <Input
                value={formData.button_text}
                onChange={(e) => setFormData({ ...formData, button_text: e.target.value })}
                placeholder="Claim"
              />
            </div>
          </div>

          {/* Requirement-specific fields */}
          {formData.requirement_type === 'discord_role' && (
            <DiscordRoleSelector
              value={formData.requirement_value?.role_id || ''}
              onChange={(roleId, roleName) => setFormData({ 
                ...formData, 
                requirement_value: { ...formData.requirement_value, role_id: roleId, role_name: roleName }
              })}
            />
          )}

          {formData.requirement_type === 'nft_holder' && (
            <div className="p-4 border rounded-lg bg-muted/50">
              <NFTCollectionSelector
                value={formData.requirement_value?.collection_address || null}
                onChange={(collection) => {
                  if (collection) {
                    setFormData({
                      ...formData,
                      requirement_value: {
                        ...formData.requirement_value,
                        collection_address: collection.address,
                        collection_name: collection.name,
                        collection_symbol: collection.symbol,
                      },
                    });
                  } else {
                    const { collection_address, collection_name, collection_symbol, ...rest } = formData.requirement_value || {};
                    setFormData({
                      ...formData,
                      requirement_value: rest,
                    });
                  }
                }}
                minAmount={formData.requirement_value?.min_amount || 1}
                onMinAmountChange={(amount) => setFormData({
                  ...formData,
                  requirement_value: { ...formData.requirement_value, min_amount: amount }
                })}
              />
            </div>
          )}

          {formData.requirement_type === 'badge_holder' && (
            <div className="space-y-2 p-4 border rounded-lg bg-muted/50">
              <Label>Badge Tier</Label>
              <Input
                value={formData.requirement_value?.tier || ''}
                onChange={(e) => setFormData({ 
                  ...formData, 
                  requirement_value: { ...formData.requirement_value, tier: e.target.value }
                })}
                placeholder="og"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Image URL (optional)</Label>
              <Input
                value={formData.image_url}
                onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                placeholder="https://..."
              />
            </div>
            <div className="space-y-2">
              <Label>Display Order</Label>
              <Input
                type="number"
                value={formData.display_order}
                onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })}
              />
            </div>
          </div>

          {/* Spotlight Settings */}
          <div className="p-4 border-2 border-lumio-primary/30 rounded-2xl bg-gradient-to-br from-lumio-primary/5 to-lumio-secondary/5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label className="text-base font-bold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-lumio-primary" />
                  Spotlight Feature
                </Label>
                <p className="text-xs text-muted-foreground">
                  Featured cards appear in the spotlight header on the rewards overview page
                </p>
              </div>
              <Switch
                checked={formData.is_featured}
                onCheckedChange={(checked) => setFormData({ ...formData, is_featured: checked })}
              />
            </div>
            
            {formData.is_featured && (
              <div className="space-y-3 pt-2 border-t border-border/50">
                <div className="flex items-center gap-2 text-sm text-lumio-primary">
                  <Star className="w-4 h-4" />
                  <span className="font-medium">Customize spotlight gradient colors</span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs">Gradient From</Label>
                    <div className="flex gap-2">
                      <Input
                        type="color"
                        value={formData.gradient_from}
                        onChange={(e) => setFormData({ ...formData, gradient_from: e.target.value })}
                        className="w-16 h-10 p-1 cursor-pointer"
                      />
                      <Input
                        value={formData.gradient_from}
                        onChange={(e) => setFormData({ ...formData, gradient_from: e.target.value })}
                        placeholder="#F97316"
                        className="flex-1"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Gradient To</Label>
                    <div className="flex gap-2">
                      <Input
                        type="color"
                        value={formData.gradient_to}
                        onChange={(e) => setFormData({ ...formData, gradient_to: e.target.value })}
                        className="w-16 h-10 p-1 cursor-pointer"
                      />
                      <Input
                        value={formData.gradient_to}
                        onChange={(e) => setFormData({ ...formData, gradient_to: e.target.value })}
                        placeholder="#DC2626"
                        className="flex-1"
                      />
                    </div>
                  </div>
                </div>
                {/* Gradient Preview */}
                <div className="h-16 rounded-xl overflow-hidden border border-border/50">
                  <div 
                    className="w-full h-full" 
                    style={{
                      background: `linear-gradient(135deg, ${formData.gradient_from}, ${formData.gradient_to})`
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Reset Claims Section (only for existing cards) */}
          {card && (
            <div className="p-4 border border-destructive/30 rounded-lg bg-destructive/5 space-y-3">
              <div className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="w-4 h-4" />
                <Label className="text-destructive font-medium">Testing Tools</Label>
              </div>
              <p className="text-xs text-muted-foreground">
                Reset all claims for this card to test the claiming flow again. This will delete all claim records and reset statistics.
              </p>
              <div className="flex items-center gap-4">
                <div className="text-sm text-muted-foreground">
                  Total Claims: <span className="font-medium text-foreground">{card.total_claims || 0}</span>
                  {' • '}
                  LP Distributed: <span className="font-medium text-foreground">{card.total_lp_distributed || 0}</span>
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={async () => {
                    if (!confirm(`Reset ALL claims for "${card.title}"? This cannot be undone.`)) return;
                    setIsResetting(true);
                    try {
                      await resetClaims.mutateAsync(card.id);
                      toast({
                        title: 'Claims Reset',
                        description: `All claims for "${card.title}" have been reset.`,
                      });
                    } catch (error: any) {
                      toast({
                        title: 'Reset Failed',
                        description: error.message || 'Failed to reset claims',
                        variant: 'destructive',
                      });
                    } finally {
                      setIsResetting(false);
                    }
                  }}
                  disabled={isResetting || (card.total_claims || 0) === 0}
                >
                  {isResetting ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <RotateCcw className="w-4 h-4 mr-2" />
                  )}
                  Reset All Claims
                </Button>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={isLoading || !formData.title || !formData.section_id}>
            {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {card ? 'Update' : 'Create'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Doll Layer Row Component
function DollLayerRow({ 
  layer, 
  onUpdate 
}: { 
  layer: LumioDollLayer; 
  onUpdate: (layer: LumioDollLayer, updates: Partial<LumioDollLayer>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState({
    lp_cost: layer.lp_cost,
    success_rate: layer.success_rate,
    reward_lp: layer.reward_lp,
    layer_name: layer.layer_name || '',
  });

  const handleSave = () => {
    onUpdate(layer, values);
    setEditing(false);
  };

  return (
    <TableRow>
      <TableCell>
        <Badge variant="outline">Level {layer.layer_level}</Badge>
      </TableCell>
      <TableCell>
        {editing ? (
          <Input
            value={values.layer_name}
            onChange={(e) => setValues({ ...values, layer_name: e.target.value })}
            className="w-32"
          />
        ) : (
          layer.layer_name || '-'
        )}
      </TableCell>
      <TableCell>
        {editing ? (
          <Input
            type="number"
            value={values.lp_cost}
            onChange={(e) => setValues({ ...values, lp_cost: parseInt(e.target.value) || 0 })}
            className="w-20"
          />
        ) : (
          <span>{layer.lp_cost} LP</span>
        )}
      </TableCell>
      <TableCell>
        {editing ? (
          <Input
            type="number"
            value={values.success_rate}
            onChange={(e) => setValues({ ...values, success_rate: parseInt(e.target.value) || 0 })}
            className="w-20"
          />
        ) : (
          <span>{layer.success_rate}%</span>
        )}
      </TableCell>
      <TableCell>
        {editing ? (
          <Input
            type="number"
            value={values.reward_lp}
            onChange={(e) => setValues({ ...values, reward_lp: parseInt(e.target.value) || 0 })}
            className="w-24"
          />
        ) : (
          <Badge className="bg-lumio-primary/20 text-lumio-primary">+{layer.reward_lp} LP</Badge>
        )}
      </TableCell>
      <TableCell>
        <Switch
          checked={layer.is_active}
          onCheckedChange={(checked) => onUpdate(layer, { is_active: checked })}
        />
      </TableCell>
      <TableCell>
        {editing ? (
          <div className="flex gap-2">
            <Button size="sm" onClick={handleSave}>Save</Button>
            <Button size="sm" variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
            <Pencil className="w-4 h-4" />
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}
