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
import { 
  RefreshCw, 
  Plus, 
  Globe, 
  Factory, 
  Search,
  Palette,
  Flame,
  BarChart3,
  X,
  ChevronUp,
  ChevronDown,
  ImageIcon
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";

interface HomepageCollection {
  id: string;
  contract_address: string;
  collection_name: string;
  collection_symbol?: string;
  is_lumio_factory: boolean;
  deployer_address?: string;
  profile_image?: string;
  collection_image?: string;
  banner_image?: string;
  created_at?: string;
  // Section-specific priorities (null = not in section)
  hero_priority: number | null;
  new_priority: number | null;
  hot_priority: number | null;
  stats_priority: number | null;
}

interface ExternalCollectionFromAPI {
  contract_address: string;
  name: string;
  symbol?: string;
  deployer_address?: string;
  profile_image?: string;
  is_verified?: boolean;
}

type SectionType = 'hero' | 'new' | 'hot' | 'stats';

export function HomepagePriorityManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [addingExternal, setAddingExternal] = useState(false);
  const [externalSearch, setExternalSearch] = useState("");

  // Fetch Lumio Factory collections
  const { data: lumioCollections, isLoading: lumioLoading, refetch: refetchLumio } = useQuery({
    queryKey: ['admin-homepage-lumio-all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_contracts')
        .select('id, contract_address, contract_name, contract_symbol, display_image, hero_priority, new_priority, hot_priority, stats_priority, banner_image, deployed_at, users!inner(wallet_address)')
        .eq('is_public', true)
        .order('deployed_at', { ascending: false });

      if (error) throw error;

      return (data || []).map((item: any) => ({
        id: item.id,
        contract_address: item.contract_address,
        collection_name: item.contract_name,
        collection_symbol: item.contract_symbol,
        hero_priority: item.hero_priority,
        new_priority: item.new_priority,
        hot_priority: item.hot_priority,
        stats_priority: item.stats_priority,
        banner_image: item.banner_image,
        profile_image: item.display_image,
        is_lumio_factory: true,
        deployer_address: item.users?.wallet_address || undefined,
        created_at: item.deployed_at,
      })) as HomepageCollection[];
    },
  });

  // Fetch External collections from our settings table
  const { data: externalCollections, isLoading: externalLoading, refetch: refetchExternal } = useQuery({
    queryKey: ['admin-homepage-external-all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('external_collection_settings')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('external_collection_settings error:', error.message);
        return [];
      }

      return (data || []).map((item) => ({
        id: item.id,
        contract_address: item.contract_address,
        collection_name: item.collection_name,
        collection_symbol: item.collection_symbol,
        hero_priority: item.hero_priority,
        new_priority: item.new_priority,
        hot_priority: item.hot_priority,
        stats_priority: item.stats_priority,
        banner_image: item.banner_image,
        is_lumio_factory: false,
        deployer_address: item.deployer_address,
        profile_image: item.profile_image,
        created_at: item.created_at,
      })) as HomepageCollection[];
    },
  });

  // Fetch all external collections from Indexer API (for adding new ones)
  const { data: indexerCollections } = useExternalCollections(1, 200, false);

  // Combine all collections
  const allCollections = useMemo(() => {
    return [...(lumioCollections || []), ...(externalCollections || [])];
  }, [lumioCollections, externalCollections]);

  // Get collections for a specific section (those with non-null priority)
  const getCollectionsForSection = (section: SectionType) => {
    const priorityKey = `${section}_priority` as keyof HomepageCollection;
    return allCollections
      .filter(c => c[priorityKey] !== null && c[priorityKey] !== undefined)
      .sort((a, b) => {
        const aPriority = a[priorityKey] as number;
        const bPriority = b[priorityKey] as number;
        return aPriority - bPriority;
      });
  };

  // Get collections NOT in a specific section (those with null priority)
  const getAvailableCollections = (section: SectionType) => {
    const priorityKey = `${section}_priority` as keyof HomepageCollection;
    return allCollections
      .filter(c => c[priorityKey] === null || c[priorityKey] === undefined)
      .filter(c => {
        if (!searchTerm) return true;
        const term = searchTerm.toLowerCase();
        return (
          c.collection_name.toLowerCase().includes(term) ||
          c.contract_address.toLowerCase().includes(term)
        );
      });
  };

  // Available external collections (from Indexer, not yet added to our system)
  const availableExternalCollections = useMemo(() => {
    const collections = (indexerCollections?.collections || []) as any[];
    if (!collections.length) return [];

    const existingAddresses = new Set(
      (externalCollections || []).map(c => c.contract_address.toLowerCase())
    );
    const lumioAddresses = new Set(
      (lumioCollections || []).map(c => c.contract_address.toLowerCase())
    );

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
  }, [indexerCollections, externalCollections, lumioCollections, externalSearch]);

  // Add collection to a section
  const addToSection = async (collection: HomepageCollection, section: SectionType) => {
    setSaving(collection.id);
    try {
      const priorityKey = `${section}_priority`;
      const currentCollections = getCollectionsForSection(section);
      const newPriority = currentCollections.length + 1;

      if (collection.is_lumio_factory) {
        const { error } = await supabase
          .from('user_contracts')
          .update({ [priorityKey]: newPriority })
          .eq('id', collection.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('external_collection_settings')
          .update({ [priorityKey]: newPriority })
          .eq('id', collection.id);
        if (error) throw error;
      }

      toast({
        title: "Collection Added",
        description: `${collection.collection_name} added to ${getSectionName(section)}`,
      });

      invalidateQueries();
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

  // Remove collection from a section
  const removeFromSection = async (collection: HomepageCollection, section: SectionType) => {
    setSaving(collection.id);
    try {
      const priorityKey = `${section}_priority`;

      if (collection.is_lumio_factory) {
        const { error } = await supabase
          .from('user_contracts')
          .update({ [priorityKey]: null })
          .eq('id', collection.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('external_collection_settings')
          .update({ [priorityKey]: null })
          .eq('id', collection.id);
        if (error) throw error;
      }

      // Reorder remaining collections
      await reorderAfterRemoval(section, collection);

      toast({
        title: "Collection Removed",
        description: `${collection.collection_name} removed from ${getSectionName(section)}`,
      });

      invalidateQueries();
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

  // Reorder after removal to keep sequential numbering
  const reorderAfterRemoval = async (section: SectionType, removedCollection: HomepageCollection) => {
    const priorityKey = `${section}_priority` as keyof HomepageCollection;
    const remainingCollections = getCollectionsForSection(section)
      .filter(c => c.id !== removedCollection.id);

    for (let i = 0; i < remainingCollections.length; i++) {
      const col = remainingCollections[i];
      if (col.is_lumio_factory) {
        await supabase
          .from('user_contracts')
          .update({ [priorityKey]: i + 1 })
          .eq('id', col.id);
      } else {
        await supabase
          .from('external_collection_settings')
          .update({ [priorityKey]: i + 1 })
          .eq('id', col.id);
      }
    }
  };

  // Move collection up in order
  const moveUp = async (collection: HomepageCollection, section: SectionType) => {
    const priorityKey = `${section}_priority` as keyof HomepageCollection;
    const currentPriority = collection[priorityKey] as number;
    if (currentPriority <= 1) return;

    setSaving(collection.id);
    try {
      const collections = getCollectionsForSection(section);
      const swapWith = collections.find(c => (c[priorityKey] as number) === currentPriority - 1);

      if (swapWith) {
        // Swap priorities
        if (collection.is_lumio_factory) {
          await supabase.from('user_contracts').update({ [priorityKey]: currentPriority - 1 }).eq('id', collection.id);
        } else {
          await supabase.from('external_collection_settings').update({ [priorityKey]: currentPriority - 1 }).eq('id', collection.id);
        }

        if (swapWith.is_lumio_factory) {
          await supabase.from('user_contracts').update({ [priorityKey]: currentPriority }).eq('id', swapWith.id);
        } else {
          await supabase.from('external_collection_settings').update({ [priorityKey]: currentPriority }).eq('id', swapWith.id);
        }
      }

      invalidateQueries();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  // Move collection down in order
  const moveDown = async (collection: HomepageCollection, section: SectionType) => {
    const priorityKey = `${section}_priority` as keyof HomepageCollection;
    const currentPriority = collection[priorityKey] as number;
    const collections = getCollectionsForSection(section);
    if (currentPriority >= collections.length) return;

    setSaving(collection.id);
    try {
      const swapWith = collections.find(c => (c[priorityKey] as number) === currentPriority + 1);

      if (swapWith) {
        // Swap priorities
        if (collection.is_lumio_factory) {
          await supabase.from('user_contracts').update({ [priorityKey]: currentPriority + 1 }).eq('id', collection.id);
        } else {
          await supabase.from('external_collection_settings').update({ [priorityKey]: currentPriority + 1 }).eq('id', collection.id);
        }

        if (swapWith.is_lumio_factory) {
          await supabase.from('user_contracts').update({ [priorityKey]: currentPriority }).eq('id', swapWith.id);
        } else {
          await supabase.from('external_collection_settings').update({ [priorityKey]: currentPriority }).eq('id', swapWith.id);
        }
      }

      invalidateQueries();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  // Add external collection to our system
  const addExternalCollection = async (collection: ExternalCollectionFromAPI) => {
    setAddingExternal(true);
    try {
      const { error } = await supabase
        .from('external_collection_settings')
        .insert({
          contract_address: collection.contract_address.toLowerCase(),
          collection_name: collection.name,
          collection_symbol: collection.symbol || null,
          deployer_address: collection.deployer_address || null,
          profile_image: collection.profile_image || null,
          homepage_priority: 0,
        });

      if (error) throw new Error(error.message);

      toast({
        title: "Collection Added",
        description: `${collection.name} added. You can now assign it to any section.`,
      });

      invalidateQueries();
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

  // Update banner image for a collection
  const updateBanner = async (collection: HomepageCollection, bannerUrl: string) => {
    setSaving(collection.id);
    try {
      if (collection.is_lumio_factory) {
        const { error } = await supabase
          .from('user_contracts')
          .update({ banner_image: bannerUrl || null })
          .eq('id', collection.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('external_collection_settings')
          .update({ banner_image: bannerUrl || null })
          .eq('id', collection.id);
        if (error) throw error;
      }

      toast({
        title: "Banner Updated",
        description: `Banner image updated for ${collection.collection_name}`,
      });

      invalidateQueries();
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
  const getSectionName = (section: SectionType) => {
    switch (section) {
      case 'hero': return 'Hero Carousel';
      case 'new': return 'New Collections';
      case 'hot': return 'Hot Collections';
      case 'stats': return 'Stats Table';
    }
  };

  const invalidateQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-homepage-lumio-all'] });
    queryClient.invalidateQueries({ queryKey: ['admin-homepage-external-all'] });
    queryClient.invalidateQueries({ queryKey: ['homepage-hero-carousel'] });
    queryClient.invalidateQueries({ queryKey: ['homepage-new-collections'] });
    queryClient.invalidateQueries({ queryKey: ['homepage-hot-collections'] });
    queryClient.invalidateQueries({ queryKey: ['homepage-stats-collections'] });
    queryClient.invalidateQueries({ queryKey: ['all-collection-stats'] });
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
          <CardTitle>Homepage Display Priority</CardTitle>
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
              <CardTitle>Homepage Display Priority</CardTitle>
              <CardDescription>
                Control which collections appear in each homepage section. Each section has independent ordering.
                <br />
                <span className="text-muted-foreground">
                  Add collections from the left panel, then reorder them on the right.
                </span>
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={refetchAll}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="hero" className="space-y-4">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="hero" className="flex items-center gap-2">
                <Globe className="h-4 w-4" />
                Hero ({getCollectionsForSection('hero').length})
              </TabsTrigger>
              <TabsTrigger value="new" className="flex items-center gap-2">
                <Palette className="h-4 w-4" />
                Featured ({getCollectionsForSection('new').length})
              </TabsTrigger>
              <TabsTrigger value="hot" className="flex items-center gap-2">
                <Flame className="h-4 w-4" />
                Hot ({getCollectionsForSection('hot').length})
              </TabsTrigger>
              <TabsTrigger value="stats" className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4" />
                Stats ({getCollectionsForSection('stats').length})
              </TabsTrigger>
              <TabsTrigger value="add" className="flex items-center gap-2">
                <Plus className="h-4 w-4" />
                Add External
              </TabsTrigger>
            </TabsList>

            <TabsContent value="hero">
              <HeroSectionManager
                selectedCollections={getCollectionsForSection('hero')}
                availableCollections={getAvailableCollections('hero')}
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                onAdd={(c) => addToSection(c, 'hero')}
                onRemove={(c) => removeFromSection(c, 'hero')}
                onMoveUp={(c) => moveUp(c, 'hero')}
                onMoveDown={(c) => moveDown(c, 'hero')}
                onUpdateBanner={updateBanner}
                saving={saving}
              />
            </TabsContent>

            <TabsContent value="new">
              <SectionManager
                section="new"
                sectionName="Featured Collections Grid"
                sectionDescription="Collections shown in the 'Featured Collections' section on homepage (shows up to 8 in a 4-column grid)"
                selectedCollections={getCollectionsForSection('new')}
                availableCollections={getAvailableCollections('new')}
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                onAdd={(c) => addToSection(c, 'new')}
                onRemove={(c) => removeFromSection(c, 'new')}
                onMoveUp={(c) => moveUp(c, 'new')}
                onMoveDown={(c) => moveDown(c, 'new')}
                saving={saving}
              />
            </TabsContent>

            <TabsContent value="hot">
              <SectionManager
                section="hot"
                sectionName="Hot Collections Carousel"
                sectionDescription="Collections shown in the 'Hot Collections' carousel on homepage (max 12 displayed)"
                selectedCollections={getCollectionsForSection('hot')}
                availableCollections={getAvailableCollections('hot')}
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                onAdd={(c) => addToSection(c, 'hot')}
                onRemove={(c) => removeFromSection(c, 'hot')}
                onMoveUp={(c) => moveUp(c, 'hot')}
                onMoveDown={(c) => moveDown(c, 'hot')}
                saving={saving}
              />
            </TabsContent>

            <TabsContent value="stats">
              <SectionManager
                section="stats"
                sectionName="Collection Stats Table"
                sectionDescription="Collections shown in the stats table on homepage sidebar (max 20 displayed)"
                selectedCollections={getCollectionsForSection('stats')}
                availableCollections={getAvailableCollections('stats')}
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                onAdd={(c) => addToSection(c, 'stats')}
                onRemove={(c) => removeFromSection(c, 'stats')}
                onMoveUp={(c) => moveUp(c, 'stats')}
                onMoveDown={(c) => moveDown(c, 'stats')}
                saving={saving}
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
                  Add external Gravity NFT collections to the system. Once added, you can assign them to any section (New, Hot, Stats).
                </p>

                <ScrollArea className="h-[400px] border rounded-md">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Collection</TableHead>
                        <TableHead>Contract Address</TableHead>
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
                      {availableExternalCollections.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                            No external collections available to add
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}

// Hero Section Manager Component - Two panel layout with banner editing
interface HeroSectionManagerProps {
  selectedCollections: HomepageCollection[];
  availableCollections: HomepageCollection[];
  searchTerm: string;
  onSearchChange: (value: string) => void;
  onAdd: (collection: HomepageCollection) => void;
  onRemove: (collection: HomepageCollection) => void;
  onMoveUp: (collection: HomepageCollection) => void;
  onMoveDown: (collection: HomepageCollection) => void;
  onUpdateBanner: (collection: HomepageCollection, bannerUrl: string) => void;
  saving: string | null;
}

function HeroSectionManager({
  selectedCollections,
  availableCollections,
  searchTerm,
  onSearchChange,
  onAdd,
  onRemove,
  onMoveUp,
  onMoveDown,
  onUpdateBanner,
  saving,
}: HeroSectionManagerProps) {
  const [editingBanner, setEditingBanner] = useState<string | null>(null);
  const [bannerInput, setBannerInput] = useState<string>("");

  const startEditingBanner = (collection: HomepageCollection) => {
    setEditingBanner(collection.id);
    setBannerInput(collection.banner_image || "");
  };

  const saveBanner = (collection: HomepageCollection) => {
    onUpdateBanner(collection, bannerInput);
    setEditingBanner(null);
    setBannerInput("");
  };

  const cancelEditingBanner = () => {
    setEditingBanner(null);
    setBannerInput("");
  };

  return (
    <div className="grid grid-cols-2 gap-6">
      {/* Left side - Available Collections */}
      <div className="space-y-3">
        <div>
          <h3 className="font-semibold text-sm mb-1">Available Collections</h3>
          <p className="text-xs text-muted-foreground">Click + to add to Hero Carousel</p>
        </div>
        
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search collections..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="h-8"
          />
        </div>

        <ScrollArea className="h-[400px] border rounded-md">
          <div className="p-2 space-y-1">
            {availableCollections.map((collection) => (
              <div
                key={collection.id}
                className="flex items-center justify-between p-2 rounded-md hover:bg-muted/50 group"
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {collection.profile_image ? (
                    <img 
                      src={collection.profile_image} 
                      alt={collection.collection_name}
                      className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                      {collection.is_lumio_factory ? (
                        <Factory className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <Globe className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{collection.collection_name}</p>
                    <div className="flex items-center gap-1">
                      <Badge variant={collection.is_lumio_factory ? "default" : "outline"} className="text-[10px] px-1 py-0">
                        {collection.is_lumio_factory ? "Lumio" : "External"}
                      </Badge>
                    </div>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() => onAdd(collection)}
                  disabled={saving === collection.id}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            ))}
            {availableCollections.length === 0 && (
              <p className="text-center text-muted-foreground py-8 text-sm">
                {searchTerm ? "No matching collections" : "All collections are already added"}
              </p>
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Right side - Hero Carousel Collections with Banner */}
      <div className="space-y-3">
        <div>
          <h3 className="font-semibold text-sm mb-1">Hero Carousel</h3>
          <p className="text-xs text-muted-foreground">Collections displayed in the main hero slider (shows profile + banner images)</p>
        </div>

        <div className="text-xs text-muted-foreground">
          {selectedCollections.length} collection{selectedCollections.length !== 1 ? 's' : ''} selected
        </div>

        <ScrollArea className="h-[400px] border rounded-md bg-muted/20">
          <div className="p-2 space-y-2">
            {selectedCollections.map((collection, index) => (
              <div
                key={collection.id}
                className="flex flex-col gap-2 p-3 rounded-md bg-background border"
              >
                {/* Main row with controls */}
                <div className="flex items-center gap-2">
                  <div className="flex flex-col items-center gap-0.5">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-5 w-5 p-0"
                      onClick={() => onMoveUp(collection)}
                      disabled={index === 0 || saving === collection.id}
                    >
                      <ChevronUp className="h-3 w-3" />
                    </Button>
                    <span className="text-xs font-bold text-muted-foreground w-5 text-center">
                      {collection.hero_priority}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-5 w-5 p-0"
                      onClick={() => onMoveDown(collection)}
                      disabled={index === selectedCollections.length - 1 || saving === collection.id}
                    >
                      <ChevronDown className="h-3 w-3" />
                    </Button>
                  </div>

                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {collection.profile_image ? (
                      <img 
                        src={collection.profile_image} 
                        alt={collection.collection_name}
                        className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                        {collection.is_lumio_factory ? (
                          <Factory className="h-5 w-5 text-muted-foreground" />
                        ) : (
                          <Globe className="h-5 w-5 text-muted-foreground" />
                        )}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-sm truncate">{collection.collection_name}</p>
                      <Badge variant={collection.is_lumio_factory ? "default" : "outline"} className="text-[10px] px-1 py-0">
                        {collection.is_lumio_factory ? "Lumio" : "External"}
                      </Badge>
                    </div>
                  </div>

                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={() => onRemove(collection)}
                    disabled={saving === collection.id}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {/* Banner section */}
                <div className="ml-8 pl-2 border-l-2 border-muted overflow-hidden">
                  {editingBanner === collection.id ? (
                    <div className="flex items-center gap-2">
                      <Input
                        placeholder="Enter banner image URL..."
                        value={bannerInput}
                        onChange={(e) => setBannerInput(e.target.value)}
                        className="h-8 text-xs flex-1 min-w-0"
                      />
                      <Button
                        size="sm"
                        variant="default"
                        className="h-8 px-2"
                        onClick={() => saveBanner(collection)}
                        disabled={saving === collection.id}
                      >
                        Save
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 px-2"
                        onClick={cancelEditingBanner}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 w-full">
                      {collection.banner_image ? (
                        <div className="flex items-center gap-2 flex-1 min-w-0 overflow-hidden">
                          <img 
                            src={collection.banner_image} 
                            alt="Banner"
                            className="w-16 h-8 rounded object-cover flex-shrink-0"
                          />
                          <span className="text-xs text-muted-foreground truncate max-w-[200px]">
                            {collection.banner_image}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground flex items-center gap-1 flex-1">
                          <ImageIcon className="h-3 w-3" />
                          No custom banner (uses profile image)
                        </span>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs flex-shrink-0"
                        onClick={() => startEditingBanner(collection)}
                      >
                        {collection.banner_image ? "Edit" : "Add"} Banner
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {selectedCollections.length === 0 && (
              <p className="text-center text-muted-foreground py-8 text-sm">
                No collections added yet. Add from the left panel.
              </p>
            )}
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}

// Section Manager Component - Two panel layout
interface SectionManagerProps {
  section: SectionType;
  sectionName: string;
  sectionDescription: string;
  selectedCollections: HomepageCollection[];
  availableCollections: HomepageCollection[];
  searchTerm: string;
  onSearchChange: (value: string) => void;
  onAdd: (collection: HomepageCollection) => void;
  onRemove: (collection: HomepageCollection) => void;
  onMoveUp: (collection: HomepageCollection) => void;
  onMoveDown: (collection: HomepageCollection) => void;
  saving: string | null;
}

function SectionManager({
  section,
  sectionName,
  sectionDescription,
  selectedCollections,
  availableCollections,
  searchTerm,
  onSearchChange,
  onAdd,
  onRemove,
  onMoveUp,
  onMoveDown,
  saving,
}: SectionManagerProps) {
  const priorityKey = `${section}_priority` as keyof HomepageCollection;

  return (
    <div className="grid grid-cols-2 gap-6">
      {/* Left side - Available Collections */}
      <div className="space-y-3">
        <div>
          <h3 className="font-semibold text-sm mb-1">Available Collections</h3>
          <p className="text-xs text-muted-foreground">Click + to add to {sectionName}</p>
        </div>
        
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search collections..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="h-8"
          />
        </div>

        <ScrollArea className="h-[350px] border rounded-md">
          <div className="p-2 space-y-1">
            {availableCollections.map((collection) => (
              <div
                key={collection.id}
                className="flex items-center justify-between p-2 rounded-md hover:bg-muted/50 group"
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {collection.profile_image ? (
                    <img 
                      src={collection.profile_image} 
                      alt={collection.collection_name}
                      className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                      {collection.is_lumio_factory ? (
                        <Factory className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <Globe className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{collection.collection_name}</p>
                    <div className="flex items-center gap-1">
                      <Badge variant={collection.is_lumio_factory ? "default" : "outline"} className="text-[10px] px-1 py-0">
                        {collection.is_lumio_factory ? "Lumio" : "External"}
                      </Badge>
                    </div>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() => onAdd(collection)}
                  disabled={saving === collection.id}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            ))}
            {availableCollections.length === 0 && (
              <p className="text-center text-muted-foreground py-8 text-sm">
                {searchTerm ? "No matching collections" : "All collections are already added"}
              </p>
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Right side - Selected Collections */}
      <div className="space-y-3">
        <div>
          <h3 className="font-semibold text-sm mb-1">{sectionName}</h3>
          <p className="text-xs text-muted-foreground">{sectionDescription}</p>
        </div>

        <div className="text-xs text-muted-foreground">
          {selectedCollections.length} collection{selectedCollections.length !== 1 ? 's' : ''} selected
        </div>

        <ScrollArea className="h-[350px] border rounded-md bg-muted/20">
          <div className="p-2 space-y-1">
            {selectedCollections.map((collection, index) => (
              <div
                key={collection.id}
                className="flex items-center gap-2 p-2 rounded-md bg-background border"
              >
                <div className="flex flex-col items-center gap-0.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-5 w-5 p-0"
                    onClick={() => onMoveUp(collection)}
                    disabled={index === 0 || saving === collection.id}
                  >
                    <ChevronUp className="h-3 w-3" />
                  </Button>
                  <span className="text-xs font-bold text-muted-foreground w-5 text-center">
                    {collection[priorityKey]}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-5 w-5 p-0"
                    onClick={() => onMoveDown(collection)}
                    disabled={index === selectedCollections.length - 1 || saving === collection.id}
                  >
                    <ChevronDown className="h-3 w-3" />
                  </Button>
                </div>

                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {collection.profile_image ? (
                    <img 
                      src={collection.profile_image} 
                      alt={collection.collection_name}
                      className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                      {collection.is_lumio_factory ? (
                        <Factory className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <Globe className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{collection.collection_name}</p>
                    <Badge variant={collection.is_lumio_factory ? "default" : "outline"} className="text-[10px] px-1 py-0">
                      {collection.is_lumio_factory ? "Lumio" : "External"}
                    </Badge>
                  </div>
                </div>

                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={() => onRemove(collection)}
                  disabled={saving === collection.id}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
            {selectedCollections.length === 0 && (
              <p className="text-center text-muted-foreground py-8 text-sm">
                No collections added yet. Add from the left panel.
              </p>
            )}
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
