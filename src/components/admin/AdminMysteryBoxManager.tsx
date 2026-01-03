import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { 
  Package, 
  Plus, 
  Trash2, 
  Edit2, 
  Loader2,
  Gift,
  Star,
  Sparkles,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import {
  useAdminMysteryBoxes,
  useAdminBoxItems,
  useAdminBoxPurchases,
  useCreateMysteryBox,
  useUpdateMysteryBox,
  useDeleteMysteryBox,
  useCreateBoxItem,
  useUpdateBoxItem,
  useDeleteBoxItem,
} from '@/hooks/useMysteryBoxAdmin';

const RARITY_COLORS = {
  common: 'text-gray-400',
  uncommon: 'text-green-500',
  rare: 'text-blue-500',
  epic: 'text-purple-500',
  legendary: 'text-yellow-500',
};

const ITEM_TYPES = [
  'lp_boost', 'lp_gain', 'g_token', 'nft', 
  'mystery_box', 'merchandise', 'discord_role', 'nothing'
];

// Value data templates for each item type
const VALUE_DATA_TEMPLATES: Record<string, { template: object; description: string }> = {
  lp_boost: {
    template: { multiplier: 2, duration_days: 7 },
    description: 'multiplier: 2/3/4, duration_days: 7-21',
  },
  lp_gain: {
    template: { amount: 200 },
    description: 'amount: 200, 300, 500, 1000 LP',
  },
  g_token: {
    template: { amount: 5 },
    description: 'amount: 2, 5, 10, 15, 20 G tokens',
  },
  nft: {
    template: { collection_address: '0x...', token_ids: ['1', '2', '3'] },
    description: 'collection_address + token_ids array',
  },
  mystery_box: {
    template: { box_id: 'uuid-of-box' },
    description: 'box_id: UUID of another mystery box',
  },
  merchandise: {
    template: { item_name: 'T-Shirt', redemption_code: '' },
    description: 'Physical item - admin fulfillment',
  },
  discord_role: {
    template: { role_id: '123456789', role_name: 'VIP' },
    description: 'Discord role ID to grant',
  },
  nothing: {
    template: {},
    description: 'Empty reward - better luck next time!',
  },
};

const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export function AdminMysteryBoxManager() {
  const { toast } = useToast();
  const [selectedBox, setSelectedBox] = useState<string | null>(null);
  const [boxDialogOpen, setBoxDialogOpen] = useState(false);
  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [editingBox, setEditingBox] = useState<any>(null);
  const [editingItem, setEditingItem] = useState<any>(null);

  const { data: boxes, isLoading: boxesLoading } = useAdminMysteryBoxes();
  const { data: items, isLoading: itemsLoading } = useAdminBoxItems(selectedBox);
  const { data: purchases } = useAdminBoxPurchases(selectedBox);

  const createBox = useCreateMysteryBox();
  const updateBox = useUpdateMysteryBox();
  const deleteBox = useDeleteMysteryBox();
  const createItem = useCreateBoxItem();
  const updateItem = useUpdateBoxItem();
  const deleteItem = useDeleteBoxItem();

  // Box form state
  const [boxForm, setBoxForm] = useState({
    name: '',
    description: '',
    lp_cost: 300,
    theme_color: '#E0B0FF',
    image_url: '',
    box_image_url: '',
    is_active: true,
    stock_limit: null as number | null,
    stock_remaining: null as number | null,
    priority: 0,
    display_order: 0,
    min_items: 1,
    max_items: 1,
  });

  // Item form state
  const [itemForm, setItemForm] = useState({
    name: '',
    description: '',
    item_type: 'lp_gain',
    rarity: 'common',
    drop_weight: 10,
    value_data: '{}',
    image_url: '',
    is_active: true,
  });

  useEffect(() => {
    if (editingBox) {
      setBoxForm({
        name: editingBox.name,
        description: editingBox.description || '',
        lp_cost: editingBox.lp_cost,
        theme_color: editingBox.theme_color || '#E0B0FF',
        image_url: editingBox.image_url || '',
        box_image_url: (editingBox as any).box_image_url || '',
        is_active: editingBox.is_active,
        stock_limit: editingBox.stock_limit,
        stock_remaining: editingBox.stock_remaining,
        priority: editingBox.priority,
        display_order: (editingBox as any).display_order || 0,
        min_items: (editingBox as any).min_items || 1,
        max_items: (editingBox as any).max_items || 1,
      });
    }
  }, [editingBox, boxDialogOpen]);

  useEffect(() => {
    if (editingItem) {
      setItemForm({
        name: editingItem.name,
        description: editingItem.description || '',
        item_type: editingItem.item_type,
        rarity: editingItem.rarity,
        drop_weight: editingItem.drop_weight,
        value_data: JSON.stringify(editingItem.value_data || {}, null, 2),
        image_url: editingItem.image_url || '',
        is_active: editingItem.is_active,
      });
    }
  }, [editingItem, itemDialogOpen]);

  const handleBoxSubmit = async () => {
    try {
      if (editingBox) {
        await updateBox.mutateAsync({
          id: editingBox.id,
          params: boxForm,
        });
        toast({ title: 'Box updated successfully' });
      } else {
        await createBox.mutateAsync(boxForm);
        toast({ title: 'Box created successfully' });
      }
      setBoxDialogOpen(false);
      setEditingBox(null);
      setBoxForm({
        name: '',
        description: '',
        lp_cost: 300,
        theme_color: '#E0B0FF',
        image_url: '',
        box_image_url: '',
        is_active: true,
        stock_limit: null,
        stock_remaining: null,
        priority: 0,
        display_order: 0,
        min_items: 1,
        max_items: 1,
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const handleItemSubmit = async () => {
    if (!selectedBox) return;

    try {
      const valueData = JSON.parse(itemForm.value_data);
      
      if (editingItem) {
        await updateItem.mutateAsync({
          id: editingItem.id,
          params: { 
            ...itemForm, 
            item_type: itemForm.item_type as any,
            rarity: itemForm.rarity as any,
            value_data: valueData 
          },
        });
        toast({ title: 'Item updated successfully' });
      } else {
        await createItem.mutateAsync({
          ...itemForm,
          item_type: itemForm.item_type as any,
          rarity: itemForm.rarity as any,
          box_id: selectedBox,
          value_data: valueData,
        });
        toast({ title: 'Item created successfully' });
      }
      setItemDialogOpen(false);
      setEditingItem(null);
      setItemForm({
        name: '',
        description: '',
        item_type: 'lp_gain',
        rarity: 'common',
        drop_weight: 10,
        value_data: '{}',
        image_url: '',
        is_active: true,
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const handleDeleteBox = async (id: string) => {
    if (!confirm('Delete this mystery box? This will also delete all its items.')) return;
    
    try {
      await deleteBox.mutateAsync(id);
      toast({ title: 'Box deleted successfully' });
      if (selectedBox === id) setSelectedBox(null);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (!confirm('Delete this item from the mystery box?')) return;
    
    try {
      await deleteItem.mutateAsync({ id, boxId: selectedBox! });
      toast({ title: 'Item deleted successfully' });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Mystery Box Management</h2>
          <p className="text-muted-foreground">Create boxes, configure items, and manage drop rates</p>
        </div>
        <Button onClick={() => { setEditingBox(null); setBoxDialogOpen(true); }}>
          <Plus className="w-4 h-4 mr-2" />
          New Box
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Mystery Boxes List */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Mystery Boxes</CardTitle>
          </CardHeader>
          <CardContent>
            {boxesLoading ? (
              <div className="flex justify-center p-8">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : boxes && boxes.length > 0 ? (
              <div className="space-y-2">
                {boxes.map((box) => (
                  <div
                    key={box.id}
                    className={cn(
                      'p-3 rounded-lg border cursor-pointer transition-colors',
                      selectedBox === box.id
                        ? 'bg-lumio-primary/10 border-lumio-primary'
                        : 'hover:bg-muted/50'
                    )}
                    onClick={() => setSelectedBox(box.id)}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Package className="w-4 h-4" style={{ color: box.theme_color }} />
                        <span className="font-semibold">{box.name}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingBox(box);
                            setBoxDialogOpen(true);
                          }}
                        >
                          <Edit2 className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteBox(box.id);
                          }}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {box.lp_cost} LP
                      {box.stock_limit && ` • ${box.stock_remaining}/${box.stock_limit} left`}
                    </div>
                    {!box.is_active && (
                      <Badge variant="secondary" className="mt-2">Inactive</Badge>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-8">No boxes yet</p>
            )}
          </CardContent>
        </Card>

        {/* Box Items */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>
                {selectedBox ? 'Box Items' : 'Select a Box'}
              </CardTitle>
              {selectedBox && (
                <Button onClick={() => { setEditingItem(null); setItemDialogOpen(true); }}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Item
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {!selectedBox ? (
              <p className="text-center text-muted-foreground py-8">
                Select a mystery box to manage its items
              </p>
            ) : itemsLoading ? (
              <div className="flex justify-center p-8">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : items && items.length > 0 ? (
              <div className="space-y-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Rarity</TableHead>
                      <TableHead>Weight</TableHead>
                      <TableHead className="w-[100px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{item.name}</div>
                            {item.description && (
                              <div className="text-sm text-muted-foreground">{item.description}</div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{item.item_type}</Badge>
                        </TableCell>
                        <TableCell>
                          <span className={cn('font-semibold capitalize', RARITY_COLORS[item.rarity])}>
                            {item.rarity}
                          </span>
                        </TableCell>
                        <TableCell>
                          {item.drop_weight}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setEditingItem(item);
                                setItemDialogOpen(true);
                              }}
                            >
                              <Edit2 className="w-3 h-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteItem(item.id)}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                {/* Purchase Stats */}
                {purchases && purchases.length > 0 && (
                  <Card className="bg-muted/50">
                    <CardHeader>
                      <CardTitle className="text-sm">Recent Purchases</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-2xl font-bold">{purchases.length}</p>
                      <p className="text-sm text-muted-foreground">Total purchases</p>
                    </CardContent>
                  </Card>
                )}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-8">No items in this box</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Box Dialog */}
      <Dialog open={boxDialogOpen} onOpenChange={setBoxDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingBox ? 'Edit Mystery Box' : 'Create Mystery Box'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name *</Label>
              <Input
                value={boxForm.name}
                onChange={(e) => setBoxForm({ ...boxForm, name: e.target.value })}
                placeholder="Twilight, Aurora, etc."
              />
            </div>

            <div>
              <Label>Description</Label>
              <Textarea
                value={boxForm.description}
                onChange={(e) => setBoxForm({ ...boxForm, description: e.target.value })}
                placeholder="A gentle glow of possibility..."
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>LP Cost *</Label>
                <Input
                  type="number"
                  value={boxForm.lp_cost}
                  onChange={(e) => setBoxForm({ ...boxForm, lp_cost: parseInt(e.target.value) })}
                />
              </div>

              <div>
                <Label>Theme Color</Label>
                <Input
                  type="color"
                  value={boxForm.theme_color}
                  onChange={(e) => setBoxForm({ ...boxForm, theme_color: e.target.value })}
                />
              </div>
            </div>

            <div>
              <Label>Image URL</Label>
              <Input
                value={boxForm.image_url}
                onChange={(e) => setBoxForm({ ...boxForm, image_url: e.target.value })}
                placeholder="https://..."
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Stock Limit (optional)</Label>
                <Input
                  type="number"
                  value={boxForm.stock_limit || ''}
                  onChange={(e) => setBoxForm({ 
                    ...boxForm, 
                    stock_limit: e.target.value ? parseInt(e.target.value) : null 
                  })}
                  placeholder="Unlimited"
                />
              </div>

              <div>
                <Label>Stock Remaining</Label>
                <Input
                  type="number"
                  value={boxForm.stock_remaining || ''}
                  onChange={(e) => setBoxForm({ 
                    ...boxForm, 
                    stock_remaining: e.target.value ? parseInt(e.target.value) : null 
                  })}
                />
              </div>
            </div>

            <div>
              <Label>Priority (display order)</Label>
              <Input
                type="number"
                value={boxForm.priority}
                onChange={(e) => setBoxForm({ 
                  ...boxForm, 
                  priority: parseInt(e.target.value) || 0 
                })}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Higher priority boxes appear first
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Min Items Per Open</Label>
                <Input
                  type="number"
                  min={1}
                  max={3}
                  value={boxForm.min_items}
                  onChange={(e) => setBoxForm({ 
                    ...boxForm, 
                    min_items: Math.max(1, parseInt(e.target.value) || 1)
                  })}
                />
              </div>

              <div>
                <Label>Max Items Per Open</Label>
                <Input
                  type="number"
                  min={1}
                  max={3}
                  value={boxForm.max_items}
                  onChange={(e) => setBoxForm({ 
                    ...boxForm, 
                    max_items: Math.max(boxForm.min_items, parseInt(e.target.value) || 1)
                  })}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground -mt-2">
              Cheap boxes: 1 item, Expensive boxes: 1-2 items
            </p>

            <div>
              <Label>Box Image URL</Label>
              <Input
                value={boxForm.box_image_url}
                onChange={(e) => setBoxForm({ ...boxForm, box_image_url: e.target.value })}
                placeholder="https://... (image shown to users)"
              />
            </div>

            <div className="flex items-center gap-2">
              <Switch
                checked={boxForm.is_active}
                onCheckedChange={(checked) => setBoxForm({ ...boxForm, is_active: checked })}
              />
              <Label>Active</Label>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setBoxDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleBoxSubmit} disabled={createBox.isPending || updateBox.isPending}>
                {(createBox.isPending || updateBox.isPending) && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                {editingBox ? 'Update' : 'Create'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Item Dialog */}
      <Dialog open={itemDialogOpen} onOpenChange={setItemDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingItem ? 'Edit Item' : 'Add Item'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name *</Label>
              <Input
                value={itemForm.name}
                onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                placeholder="Small LP Boost"
              />
            </div>

            <div>
              <Label>Description</Label>
              <Textarea
                value={itemForm.description}
                onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                placeholder="Gain 50 LP instantly"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Item Type *</Label>
                <Select 
                  value={itemForm.item_type} 
                  onValueChange={(value) => {
                    // Auto-fill template when type changes
                    const template = VALUE_DATA_TEMPLATES[value];
                    setItemForm({ 
                      ...itemForm, 
                      item_type: value,
                      value_data: template ? JSON.stringify(template.template, null, 2) : '{}'
                    });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ITEM_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>{type}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {VALUE_DATA_TEMPLATES[itemForm.item_type] && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {VALUE_DATA_TEMPLATES[itemForm.item_type].description}
                  </p>
                )}
              </div>

              <div>
                <Label>Rarity *</Label>
                <Select value={itemForm.rarity} onValueChange={(value) => setItemForm({ ...itemForm, rarity: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {RARITIES.map((rarity) => (
                      <SelectItem key={rarity} value={rarity}>
                        <span className={cn('capitalize', RARITY_COLORS[rarity as keyof typeof RARITY_COLORS])}>
                          {rarity}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label>Drop Weight * (higher = more common)</Label>
              <Input
                type="number"
                value={itemForm.drop_weight}
                onChange={(e) => setItemForm({ ...itemForm, drop_weight: parseInt(e.target.value) })}
              />
            </div>

            <div>
              <Label>Value Data (JSON)</Label>
              <Textarea
                value={itemForm.value_data}
                onChange={(e) => setItemForm({ ...itemForm, value_data: e.target.value })}
                placeholder='{"amount": 50}'
                className="font-mono text-sm"
                rows={5}
              />
            </div>

            <div>
              <Label>Image URL</Label>
              <Input
                value={itemForm.image_url}
                onChange={(e) => setItemForm({ ...itemForm, image_url: e.target.value })}
                placeholder="https://..."
              />
            </div>

            <div className="flex items-center gap-2">
              <Switch
                checked={itemForm.is_active}
                onCheckedChange={(checked) => setItemForm({ ...itemForm, is_active: checked })}
              />
              <Label>Active</Label>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setItemDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleItemSubmit} disabled={createItem.isPending || updateItem.isPending}>
                {(createItem.isPending || updateItem.isPending) && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                {editingItem ? 'Update' : 'Add'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
