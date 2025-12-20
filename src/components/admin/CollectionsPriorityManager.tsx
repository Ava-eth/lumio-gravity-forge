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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowUp, ArrowDown, Star, Save, RefreshCw, Factory, Globe } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface CollectionMarketplacePriority {
  id: string;
  contract_address: string;
  contract_name: string;
  collection_page_priority: number;
  is_featured: boolean;
  deployed_at: string;
  creator_wallet: string;
  collection_type: 'lumio' | 'external';
}

export function CollectionsPriorityManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState<string | null>(null);
  const [priorityEdits, setPriorityEdits] = useState<Record<string, number>>({});
  const [activeTab, setActiveTab] = useState<'lumio' | 'external'>('lumio');

  // Fetch Lumio Factory collections
  const { data: lumioCollections, isLoading: lumioLoading, refetch: refetchLumio } = useQuery({
    queryKey: ['admin-collections-marketplace-priorities-lumio'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_contracts')
        .select('id, contract_address, contract_name, collection_page_priority, is_featured, deployed_at, users!inner(wallet_address)')
        .eq('is_public', true)
        .order('collection_page_priority', { ascending: false })
        .order('deployed_at', { ascending: false });

      if (error) throw error;

      return (data || []).map(item => ({
        id: item.id,
        contract_address: item.contract_address,
        contract_name: item.contract_name,
        collection_page_priority: item.collection_page_priority || 0,
        is_featured: item.is_featured || false,
        deployed_at: item.deployed_at,
        creator_wallet: (item.users as any)?.wallet_address || 'Unknown',
        collection_type: 'lumio' as const,
      })) as CollectionMarketplacePriority[];
    },
  });

  // Fetch External collections
  const { data: externalCollections, isLoading: externalLoading, refetch: refetchExternal } = useQuery({
    queryKey: ['admin-collections-marketplace-priorities-external'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('external_collection_settings')
        .select('id, contract_address, collection_name, collection_page_priority, is_featured, created_at, deployer_address')
        .order('collection_page_priority', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;

      return (data || []).map(item => ({
        id: item.id,
        contract_address: item.contract_address,
        contract_name: item.collection_name,
        collection_page_priority: item.collection_page_priority || 0,
        is_featured: item.is_featured || false,
        deployed_at: item.created_at,
        creator_wallet: item.deployer_address || 'External',
        collection_type: 'external' as const,
      })) as CollectionMarketplacePriority[];
    },
  });

  const updatePriority = async (collectionId: string, newPriority: number, collectionType: 'lumio' | 'external') => {
    setSaving(collectionId);
    try {
      const table = collectionType === 'lumio' ? 'user_contracts' : 'external_collection_settings';
      const { error } = await supabase
        .from(table)
        .update({ collection_page_priority: newPriority })
        .eq('id', collectionId);

      if (error) throw error;

      toast({
        title: "Priority Updated",
        description: `Collection marketplace priority set to ${newPriority}`,
      });

      // Clear local edit
      const { [collectionId]: _, ...rest } = priorityEdits;
      setPriorityEdits(rest);

      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ['admin-collections-marketplace-priorities-lumio'] });
      queryClient.invalidateQueries({ queryKey: ['admin-collections-marketplace-priorities-external'] });
      queryClient.invalidateQueries({ queryKey: ['priority-sorted-collections'] });
      queryClient.invalidateQueries({ queryKey: ['public-collections'] });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setSaving(null);
    }
  };

  const quickSetPriority = async (collectionId: string, priority: number, collectionType: 'lumio' | 'external') => {
    await updatePriority(collectionId, priority, collectionType);
  };

  const handlePriorityChange = (collectionId: string, value: string) => {
    const numValue = parseInt(value) || 0;
    setPriorityEdits({ ...priorityEdits, [collectionId]: numValue });
  };

  const savePriorityEdit = (collectionId: string, collectionType: 'lumio' | 'external') => {
    const newPriority = priorityEdits[collectionId];
    if (newPriority !== undefined) {
      updatePriority(collectionId, newPriority, collectionType);
    }
  };

  const refetch = () => {
    refetchLumio();
    refetchExternal();
  };

  const isLoading = lumioLoading || externalLoading;

  const renderCollectionTable = (collections: CollectionMarketplacePriority[] | undefined, collectionType: 'lumio' | 'external') => {
    if (!collections?.length) {
      return (
        <div className="text-center py-8 text-muted-foreground">
          No {collectionType === 'lumio' ? 'Lumio Factory' : 'External'} collections found
        </div>
      );
    }

    return (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Collection</TableHead>
            <TableHead>{collectionType === 'lumio' ? 'Creator' : 'Deployer'}</TableHead>
            <TableHead className="w-[120px]">Current Priority</TableHead>
            <TableHead className="w-[200px]">Set Priority</TableHead>
            <TableHead className="w-[200px]">Quick Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {collections.map((collection) => {
            const editValue = priorityEdits[collection.id];
            const hasEdit = editValue !== undefined;

            return (
              <TableRow key={collection.id}>
                <TableCell>
                  <div className="flex flex-col">
                    <div className="font-medium flex items-center gap-2">
                      {collection.contract_name}
                      {collection.is_featured && (
                        <Badge variant="secondary" className="text-xs">
                          <Star className="h-3 w-3 mr-1" />
                          Featured
                        </Badge>
                      )}
                    </div>
                    <code className="text-xs text-muted-foreground">
                      {collection.contract_address.slice(0, 10)}...
                    </code>
                  </div>
                </TableCell>
                <TableCell>
                  <code className="text-xs">
                    {collection.creator_wallet.slice(0, 8)}...
                  </code>
                </TableCell>
                <TableCell>
                  <Badge 
                    variant={collection.collection_page_priority >= 1000 ? "default" : collection.collection_page_priority >= 100 ? "secondary" : "outline"}
                  >
                    {collection.collection_page_priority}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      value={hasEdit ? editValue : collection.collection_page_priority}
                      onChange={(e) => handlePriorityChange(collection.id, e.target.value)}
                      className="w-24"
                      disabled={saving === collection.id}
                    />
                    <Button
                      size="sm"
                      onClick={() => savePriorityEdit(collection.id, collectionType)}
                      disabled={!hasEdit || saving === collection.id}
                    >
                      <Save className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => quickSetPriority(collection.id, 1000, collectionType)}
                      disabled={saving === collection.id}
                      title="Set as Lumio Official (1000)"
                    >
                      <ArrowUp className="h-4 w-4" />
                      Official
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => quickSetPriority(collection.id, 100, collectionType)}
                      disabled={saving === collection.id}
                      title="Set as Featured (100)"
                    >
                      Featured
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => quickSetPriority(collection.id, 0, collectionType)}
                      disabled={saving === collection.id}
                      title="Set as Community (0)"
                    >
                      <ArrowDown className="h-4 w-4" />
                      Reset
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    );
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Collections Page Priority</CardTitle>
          <CardDescription>Loading collections...</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Collections Page Priority</CardTitle>
            <CardDescription>
              Control the order collections appear on the Collections marketplace page. Higher priority = appears first.
              <br />
              <strong>Recommended:</strong> Lumio Official: 1000+, Featured: 100-999, Community: 0-99
              <br />
              <em className="text-xs">Note: This is separate from Homepage priority settings (New/Hot/Stats)</em>
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={refetch}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'lumio' | 'external')}>
          <TabsList className="mb-4">
            <TabsTrigger value="lumio" className="flex items-center gap-2">
              <Factory className="h-4 w-4" />
              Lumio Factory ({lumioCollections?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="external" className="flex items-center gap-2">
              <Globe className="h-4 w-4" />
              External Collections ({externalCollections?.length || 0})
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="lumio">
            {renderCollectionTable(lumioCollections, 'lumio')}
          </TabsContent>
          
          <TabsContent value="external">
            {renderCollectionTable(externalCollections, 'external')}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
