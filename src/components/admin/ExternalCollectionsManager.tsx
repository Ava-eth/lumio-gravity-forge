import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useSyncMetadata } from "@/hooks/useNFTMetadata";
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
import { 
  RefreshCw, 
  Search,
  Loader2,
  Globe,
  Database,
  ExternalLink
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

interface ExternalCollection {
  id: string;
  contract_address: string;
  collection_name: string;
  collection_symbol?: string;
  deployer_address?: string;
  profile_image?: string;
  is_featured?: boolean;
  is_official?: boolean;
  created_at?: string;
}

export function ExternalCollectionsManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [syncingContract, setSyncingContract] = useState<string | null>(null);
  
  const { syncMetadataFull, isSyncing } = useSyncMetadata();

  // Fetch External collections from settings table
  const { data: externalCollections, isLoading, refetch } = useQuery({
    queryKey: ['admin-external-collections'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('external_collection_settings')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('external_collection_settings error:', error.message);
        return [];
      }

      return data as ExternalCollection[];
    },
  });

  // Get NFT count for each collection
  const { data: nftCounts } = useQuery({
    queryKey: ['admin-external-nft-counts'],
    queryFn: async () => {
      if (!externalCollections?.length) return {};
      
      const counts: Record<string, number> = {};
      
      for (const col of externalCollections) {
        const { count, error } = await supabase
          .from('nft_metadata')
          .select('*', { count: 'exact', head: true })
          .ilike('collection_address', col.contract_address);
        
        if (!error && count !== null) {
          counts[col.contract_address.toLowerCase()] = count;
        }
      }
      
      return counts;
    },
    enabled: !!externalCollections?.length,
  });

  const handleSyncMetadata = async (collection: ExternalCollection) => {
    setSyncingContract(collection.contract_address);
    try {
      toast({
        title: "Starting Metadata Sync",
        description: `Syncing NFT metadata for ${collection.collection_name}...`,
      });
      
      await syncMetadataFull(collection.contract_address);
      
      toast({
        title: "Sync Complete",
        description: `Successfully synced metadata for ${collection.collection_name}`,
      });
      
      // Refresh NFT counts
      queryClient.invalidateQueries({ queryKey: ['admin-external-nft-counts'] });
    } catch (error: any) {
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync metadata",
        variant: "destructive",
      });
    } finally {
      setSyncingContract(null);
    }
  };

  const filteredCollections = (externalCollections || []).filter(col => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      col.collection_name.toLowerCase().includes(term) ||
      col.contract_address.toLowerCase().includes(term)
    );
  });

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>External Collections</CardTitle>
          <CardDescription>Loading collections...</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin" />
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
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5" />
                External Collections
              </CardTitle>
              <CardDescription>
                Manage external Gravity collections and sync their NFT metadata.
                <br />
                <span className="text-yellow-600 dark:text-yellow-400">
                  Use "Sync Metadata" to fetch/refresh NFT images and attributes from the blockchain.
                </span>
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or address..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Collections Table */}
          <ScrollArea className="h-[600px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Collection</TableHead>
                  <TableHead>Contract Address</TableHead>
                  <TableHead className="text-center">NFTs Synced</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCollections.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No external collections found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredCollections.map((collection) => {
                    const nftCount = nftCounts?.[collection.contract_address.toLowerCase()] || 0;
                    const isSyncingThis = syncingContract === collection.contract_address || 
                                          (isSyncing && syncingContract === collection.contract_address);
                    
                    return (
                      <TableRow key={collection.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            {collection.profile_image ? (
                              <img 
                                src={collection.profile_image} 
                                alt={collection.collection_name}
                                className="w-10 h-10 rounded-lg object-cover"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                                <Globe className="h-5 w-5 text-muted-foreground" />
                              </div>
                            )}
                            <div>
                              <p className="font-medium">{collection.collection_name}</p>
                              {collection.collection_symbol && (
                                <p className="text-xs text-muted-foreground">
                                  {collection.collection_symbol}
                                </p>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <code className="text-xs bg-muted px-2 py-1 rounded">
                              {formatAddress(collection.contract_address)}
                            </code>
                            <a
                              href={`https://explorer.gravity.xyz/address/${collection.contract_address}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-muted-foreground hover:text-foreground"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant={nftCount > 0 ? "default" : "secondary"}>
                            <Database className="h-3 w-3 mr-1" />
                            {nftCount}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center">
                          {collection.is_official ? (
                            <Badge variant="default">Official</Badge>
                          ) : collection.is_featured ? (
                            <Badge variant="secondary">Featured</Badge>
                          ) : (
                            <Badge variant="outline">Standard</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleSyncMetadata(collection)}
                            disabled={isSyncingThis}
                          >
                            {isSyncingThis ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Syncing...
                              </>
                            ) : (
                              <>
                                <RefreshCw className="h-4 w-4 mr-2" />
                                Sync Metadata
                              </>
                            )}
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
