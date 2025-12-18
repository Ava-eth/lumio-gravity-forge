import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useExternalCollections } from "@/hooks/useExternalCollectionStats";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowUp, ArrowDown, Star, Save, RefreshCw, Plus, Globe, Factory, Search } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface HomepageCollection {
  id: string;
  contract_address: string;
  collection_name: string;
  collection_symbol?: string;
  homepage_priority: number;
  is_featured: boolean;
  is_lumio_factory: boolean;
  deployer_address?: string;
  profile_image?: string;
  created_at?: string;
}

interface ExternalCollectionFromAPI {
  contract_address: string;
  name: string;
  symbol?: string;
  deployer_address?: string;
  profile_image?: string;
  is_verified?: boolean;
}

const INDEXER_BASE_URL = 'https://lumio-nft-api.possibleorieke.workers.dev/v1';

export function HomepagePriorityManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState<string | null>(null);
  const [priorityEdits, setPriorityEdits] = useState<Record<string, number>>({});
  const [searchTerm, setSearchTerm] = useState("");
  const [addingExternal, setAddingExternal] = useState(false);
  const [externalSearch, setExternalSearch] = useState("");

  // Fetch Lumio Factory collections with homepage priority
  const { data: lumioCollections, isLoading: lumioLoading, refetch: refetchLumio } = useQuery({
    queryKey: ['admin-homepage-lumio-priorities'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_contracts')
        .select('id, contract_address, contract_name, contract_symbol, homepage_priority, is_featured, deployed_at, users!inner(wallet_address)')
        .eq('is_public', true)
        .order('homepage_priority', { ascending: false })
        .order('deployed_at', { ascending: false });

      if (error) throw error;

      return (data || []).map((item: any) => ({
        id: item.id,
        contract_address: item.contract_address,
        collection_name: item.contract_name,
        collection_symbol: item.contract_symbol,
        homepage_priority: item.homepage_priority || 0,
        is_featured: item.is_featured || false,
        is_lumio_factory: true,
        deployer_address: item.users?.wallet_address || undefined,
        created_at: item.deployed_at,
      })) as HomepageCollection[];
    },
  });

  // Fetch External collections with homepage priority from our settings table
  const { data: externalSettings, isLoading: externalLoading, refetch: refetchExternal } = useQuery({
    queryKey: ['admin-homepage-external-priorities'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('external_collection_settings')
        .select('*')
        .order('homepage_priority', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) {
        // Table might not exist yet
        console.warn('external_collection_settings table error:', error.message);
        return [];
      }

      return (data || []).map((item) => ({
        id: item.id,
        contract_address: item.contract_address,
        collection_name: item.collection_name,
        collection_symbol: item.collection_symbol,
        homepage_priority: item.homepage_priority || 0,
        is_featured: item.is_featured || false,
        is_lumio_factory: false,
        deployer_address: item.deployer_address,
        profile_image: item.profile_image,
        created_at: item.created_at,
      })) as HomepageCollection[];
    },
  });

  // Fetch all external collections from Indexer API for adding new ones
  const { data: indexerCollections } = useExternalCollections(1, 200, false);

  // Combine all collections
  const allCollections = useMemo(() => {
    const lumio = lumioCollections || [];
    const external = externalSettings || [];
    return [...lumio, ...external].sort((a, b) => b.homepage_priority - a.homepage_priority);
  }, [lumioCollections, externalSettings]);

  // Filter collections by search term
  const filteredCollections = useMemo(() => {
    if (!searchTerm) return allCollections;
    const term = searchTerm.toLowerCase();
    return allCollections.filter(c => 
      c.collection_name.toLowerCase().includes(term) ||
      c.contract_address.toLowerCase().includes(term)
    );
  }, [allCollections, searchTerm]);

  // Get external collections not yet in settings
  const availableExternalCollections = useMemo(() => {
    const existingAddresses = new Set((externalSettings || []).map(e => e.contract_address.toLowerCase()));
    const lumioAddresses = new Set((lumioCollections || []).map(l => l.contract_address.toLowerCase()));
    
    // Type the indexer collections properly
    const collections = (indexerCollections?.collections || []) as any[];
    return collections
      .filter((c: any) => 
        c.collection_address &&
        !existingAddresses.has(c.collection_address.toLowerCase()) &&
        !lumioAddresses.has(c.collection_address.toLowerCase())
      )
      .filter((c: any) => {
        if (!externalSearch) return true;
        const term = externalSearch.toLowerCase();
        const name = c.collection_name || c.name || '';
        return name.toLowerCase().includes(term) || c.collection_address.toLowerCase().includes(term);
      })
      .map((c: any) => ({
        contract_address: c.collection_address,
        name: c.collection_name || c.name || 'Unknown',
        symbol: c.collection_symbol || c.symbol,
        deployer_address: c.deployer_address,
        profile_image: c.collection_image || c.profile_image,
        is_verified: c.is_verified,
      }));
  }, [indexerCollections, externalSettings, lumioCollections, externalSearch]);

  const updateLumioPriority = async (collectionId: string, newPriority: number) => {
    setSaving(collectionId);
    try {
      const { error } = await supabase
        .from('user_contracts')
        .update({ homepage_priority: newPriority })
        .eq('id', collectionId);

      if (error) throw error;

      toast({
        title: "Priority Updated",
        description: `Collection homepage priority set to ${newPriority}`,
      });

      // Clear local edit
      const { [collectionId]: _, ...rest } = priorityEdits;
      setPriorityEdits(rest);

      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ['admin-homepage-lumio-priorities'] });
      queryClient.invalidateQueries({ queryKey: ['all-collection-stats'] });
      queryClient.invalidateQueries({ queryKey: ['blockchain-collections'] });
      queryClient.invalidateQueries({ queryKey: ['homepage-lumio-priorities'] });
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

  const updateExternalPriority = async (collectionId: string, newPriority: number) => {
    setSaving(collectionId);
    try {
      // Use Supabase client with proper auth
      const { error } = await supabase
        .from('external_collection_settings')
        .update({ homepage_priority: newPriority })
        .eq('id', collectionId);

      if (error) {
        throw new Error(error.message || 'Failed to update priority');
      }

      toast({
        title: "Priority Updated",
        description: `External collection homepage priority set to ${newPriority}`,
      });

      // Clear local edit
      const { [collectionId]: _, ...rest } = priorityEdits;
      setPriorityEdits(rest);

      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ['admin-homepage-external-priorities'] });
      queryClient.invalidateQueries({ queryKey: ['all-collection-stats'] });
      queryClient.invalidateQueries({ queryKey: ['external-collections'] });
      queryClient.invalidateQueries({ queryKey: ['homepage-external-priorities'] });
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

  const updatePriority = async (collection: HomepageCollection, newPriority: number) => {
    if (collection.is_lumio_factory) {
      await updateLumioPriority(collection.id, newPriority);
    } else {
      await updateExternalPriority(collection.id, newPriority);
    }
  };

  const addExternalCollection = async (collection: ExternalCollectionFromAPI) => {
    setAddingExternal(true);
    try {
      // Use Supabase client with proper auth
      const { error } = await supabase
        .from('external_collection_settings')
        .insert({
          contract_address: collection.contract_address.toLowerCase(),
          collection_name: collection.name,
          collection_symbol: collection.symbol || null,
          deployer_address: collection.deployer_address || null,
          profile_image: collection.profile_image || null,
          homepage_priority: 0,
          is_featured: false,
        });

      if (error) {
        throw new Error(error.message || 'Failed to add collection');
      }

      toast({
        title: "Collection Added",
        description: `${collection.name} added to homepage priority management`,
      });

      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ['admin-homepage-external-priorities'] });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setAddingExternal(false);
    }
  };

  const quickSetPriority = async (collection: HomepageCollection, priority: number) => {
    await updatePriority(collection, priority);
  };

  const handlePriorityChange = (collectionId: string, value: string) => {
    const numValue = parseInt(value) || 0;
    setPriorityEdits({ ...priorityEdits, [collectionId]: numValue });
  };

  const savePriorityEdit = (collection: HomepageCollection) => {
    const newPriority = priorityEdits[collection.id];
    if (newPriority !== undefined) {
      updatePriority(collection, newPriority);
    }
  };

  const refetchAll = () => {
    refetchLumio();
    refetchExternal();
  };

  const isLoading = lumioLoading || externalLoading;

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Homepage Collections Priority</CardTitle>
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
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Homepage Collections Priority</CardTitle>
              <CardDescription className="space-y-2">
                <p>Control which collections appear in homepage carousels and stats table.</p>
                <div className="mt-2 p-3 bg-muted/50 rounded-md text-sm">
                  <p className="font-semibold mb-2">How Priority Affects Each Section:</p>
                  <ul className="space-y-1 list-disc list-inside">
                    <li><strong>New Collections:</strong> Top 12 collections sorted by priority (highest first), then by date</li>
                    <li><strong>Hot Collections:</strong> Priority ≥100 shown first, then by trading activity</li>
                    <li><strong>Collection Stats:</strong> All collections sorted by priority (highest first)</li>
                  </ul>
                  <p className="mt-2 text-muted-foreground">
                    <strong>Priority Tiers:</strong> Official (1000+) • Featured (100-999) • Community (0-99)
                  </p>
                </div>
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={refetchAll}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="all" className="space-y-4">
            <div className="flex items-center justify-between">
              <TabsList>
                <TabsTrigger value="all">
                  All ({allCollections.length})
                </TabsTrigger>
                <TabsTrigger value="lumio">
                  <Factory className="h-4 w-4 mr-1" />
                  Lumio ({lumioCollections?.length || 0})
                </TabsTrigger>
                <TabsTrigger value="external">
                  <Globe className="h-4 w-4 mr-1" />
                  External ({externalSettings?.length || 0})
                </TabsTrigger>
                <TabsTrigger value="add">
                  <Plus className="h-4 w-4 mr-1" />
                  Add External
                </TabsTrigger>
              </TabsList>
              
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search collections..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-64"
                />
              </div>
            </div>

            <TabsContent value="all">
              <CollectionsTable
                collections={filteredCollections}
                priorityEdits={priorityEdits}
                saving={saving}
                onPriorityChange={handlePriorityChange}
                onSavePriorityEdit={savePriorityEdit}
                onQuickSetPriority={quickSetPriority}
              />
            </TabsContent>

            <TabsContent value="lumio">
              <CollectionsTable
                collections={filteredCollections.filter(c => c.is_lumio_factory)}
                priorityEdits={priorityEdits}
                saving={saving}
                onPriorityChange={handlePriorityChange}
                onSavePriorityEdit={savePriorityEdit}
                onQuickSetPriority={quickSetPriority}
              />
            </TabsContent>

            <TabsContent value="external">
              <CollectionsTable
                collections={filteredCollections.filter(c => !c.is_lumio_factory)}
                priorityEdits={priorityEdits}
                saving={saving}
                onPriorityChange={handlePriorityChange}
                onSavePriorityEdit={savePriorityEdit}
                onQuickSetPriority={quickSetPriority}
              />
            </TabsContent>

            <TabsContent value="add">
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Search className="h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search external collections to add..."
                    value={externalSearch}
                    onChange={(e) => setExternalSearch(e.target.value)}
                    className="w-full max-w-md"
                  />
                </div>
                
                <p className="text-sm text-muted-foreground">
                  Add external Gravity NFT collections to the homepage priority system. 
                  Collections shown are from the Indexer API and not yet added.
                </p>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Collection</TableHead>
                      <TableHead>Contract Address</TableHead>
                      <TableHead>Deployer</TableHead>
                      <TableHead className="w-[100px]">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {availableExternalCollections.slice(0, 50).map((collection) => (
                      <TableRow key={collection.contract_address}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {collection.profile_image && (
                              <img 
                                src={collection.profile_image} 
                                alt={collection.name}
                                className="w-8 h-8 rounded-full object-cover"
                              />
                            )}
                            <div className="flex flex-col">
                              <span className="font-medium">{collection.name}</span>
                              {collection.symbol && (
                                <span className="text-xs text-muted-foreground">{collection.symbol}</span>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <code className="text-xs">
                            {collection.contract_address.slice(0, 10)}...{collection.contract_address.slice(-6)}
                          </code>
                        </TableCell>
                        <TableCell>
                          <code className="text-xs text-muted-foreground">
                            {collection.deployer_address 
                              ? `${collection.deployer_address.slice(0, 8)}...`
                              : 'Unknown'}
                          </code>
                        </TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            onClick={() => addExternalCollection(collection)}
                            disabled={addingExternal}
                          >
                            <Plus className="h-4 w-4 mr-1" />
                            Add
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                {availableExternalCollections.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    No external collections available to add
                  </div>
                )}

                {availableExternalCollections.length > 50 && (
                  <p className="text-sm text-muted-foreground text-center">
                    Showing first 50 results. Use search to find specific collections.
                  </p>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}

// Separate table component for reuse
interface CollectionsTableProps {
  collections: HomepageCollection[];
  priorityEdits: Record<string, number>;
  saving: string | null;
  onPriorityChange: (id: string, value: string) => void;
  onSavePriorityEdit: (collection: HomepageCollection) => void;
  onQuickSetPriority: (collection: HomepageCollection, priority: number) => void;
}

function CollectionsTable({
  collections,
  priorityEdits,
  saving,
  onPriorityChange,
  onSavePriorityEdit,
  onQuickSetPriority,
}: CollectionsTableProps) {
  if (!collections.length) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        No collections found
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Collection</TableHead>
          <TableHead>Type</TableHead>
          <TableHead className="w-[120px]">Priority</TableHead>
          <TableHead className="w-[180px]">Appears In</TableHead>
          <TableHead className="w-[150px]">Set Priority</TableHead>
          <TableHead className="w-[250px]">Quick Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {collections.map((collection) => {
          const editValue = priorityEdits[collection.id];
          const hasEdit = editValue !== undefined;
          const priority = collection.homepage_priority;

          // Determine which sections this collection will appear in
          const appearsInNew = priority > 0; // Higher priority = more likely in New (top 12)
          const appearsInHot = priority >= 100; // Priority 100+ guaranteed in Hot
          const appearsInStats = true; // All appear in stats, just sorted by priority

          return (
            <TableRow key={collection.id}>
              <TableCell>
                <div className="flex flex-col">
                  <div className="font-medium flex items-center gap-2">
                    {collection.profile_image && (
                      <img 
                        src={collection.profile_image} 
                        alt={collection.collection_name}
                        className="w-6 h-6 rounded-full object-cover"
                      />
                    )}
                    {collection.collection_name}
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
                <Badge variant={collection.is_lumio_factory ? "default" : "outline"}>
                  {collection.is_lumio_factory ? (
                    <><Factory className="h-3 w-3 mr-1" /> Lumio</>
                  ) : (
                    <><Globe className="h-3 w-3 mr-1" /> External</>
                  )}
                </Badge>
              </TableCell>
              <TableCell>
                <Badge 
                  variant={priority >= 1000 ? "default" : priority >= 100 ? "secondary" : "outline"}
                >
                  {priority}
                </Badge>
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  <Badge 
                    variant={appearsInNew ? "default" : "outline"} 
                    className={`text-xs ${appearsInNew ? 'bg-green-600' : 'opacity-40'}`}
                    title={appearsInNew ? "Will appear in New Collections (top 12 by priority)" : "Set priority > 0 to boost in New Collections"}
                  >
                    New
                  </Badge>
                  <Badge 
                    variant={appearsInHot ? "default" : "outline"} 
                    className={`text-xs ${appearsInHot ? 'bg-orange-600' : 'opacity-40'}`}
                    title={appearsInHot ? "Guaranteed to appear first in Hot Collections" : "Set priority ≥100 to guarantee Hot Collections placement"}
                  >
                    Hot
                  </Badge>
                  <Badge 
                    variant="outline" 
                    className="text-xs bg-blue-600/20"
                    title="All collections appear in Stats table, sorted by priority"
                  >
                    Stats
                  </Badge>
                </div>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    value={hasEdit ? editValue : collection.homepage_priority}
                    onChange={(e) => onPriorityChange(collection.id, e.target.value)}
                    className="w-24"
                    disabled={saving === collection.id}
                  />
                  <Button
                    size="sm"
                    onClick={() => onSavePriorityEdit(collection)}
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
                    onClick={() => onQuickSetPriority(collection, 1000)}
                    disabled={saving === collection.id}
                    title="Set as Official (1000)"
                  >
                    <ArrowUp className="h-4 w-4" />
                    Official
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onQuickSetPriority(collection, 100)}
                    disabled={saving === collection.id}
                    title="Set as Featured (100)"
                  >
                    Featured
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onQuickSetPriority(collection, 0)}
                    disabled={saving === collection.id}
                    title="Reset to 0"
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
}
