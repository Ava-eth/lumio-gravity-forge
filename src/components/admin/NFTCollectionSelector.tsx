/**
 * NFT Collection Selector Component
 * Allows admins to search and select NFT collections for reward requirements
 * Sources: Platform collections (user_contracts) + Gravity Explorer API
 */

import { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Check, ExternalLink, Loader2, Database, Globe } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { searchTokens, getTokenInfo, GravityTokenInfo } from '@/services/gravityExplorerApi';

// Types
interface CollectionOption {
  address: string;
  name: string;
  symbol: string;
  source: 'platform' | 'explorer';
  imageUrl?: string;
  holdersCount?: number;
  totalSupply?: number;
}

interface NFTCollectionSelectorProps {
  value: string | null;
  onChange: (collection: { address: string; name: string; symbol: string } | null) => void;
  minAmount?: number;
  onMinAmountChange?: (amount: number) => void;
}

// Fetch platform collections from Supabase
async function fetchPlatformCollections(): Promise<CollectionOption[]> {
  const { data, error } = await supabase
    .from('user_contracts')
    .select('contract_address, contract_name, contract_symbol, max_supply, total_minted')
    .order('contract_name');

  if (error) {
    console.error('[NFTCollectionSelector] Error fetching platform collections:', error);
    return [];
  }

  return (data || []).map((c) => ({
    address: c.contract_address.toLowerCase(),
    name: c.contract_name,
    symbol: c.contract_symbol,
    source: 'platform' as const,
    totalSupply: c.total_minted || c.max_supply,
  }));
}

// Search Gravity Explorer for collections
async function searchGravityCollections(query: string): Promise<CollectionOption[]> {
  if (!query || query.length < 2) return [];

  // Check if it's an address search
  if (query.startsWith('0x') && query.length === 42) {
    const tokenInfo = await getTokenInfo(query);
    if (tokenInfo && (tokenInfo.type === 'ERC-721' || tokenInfo.type === 'ERC-1155')) {
      return [{
        address: tokenInfo.address_hash.toLowerCase(),
        name: tokenInfo.name || 'Unknown Collection',
        symbol: tokenInfo.symbol || '???',
        source: 'explorer',
        imageUrl: tokenInfo.icon_url || undefined,
        holdersCount: parseInt(tokenInfo.holders_count) || 0,
        totalSupply: parseInt(tokenInfo.total_supply) || 0,
      }];
    }
    return [];
  }

  // Search by name
  const results = await searchTokens(query, 'ERC-721');
  return results.map((t) => ({
    address: t.address_hash.toLowerCase(),
    name: t.name || 'Unknown Collection',
    symbol: t.symbol || '???',
    source: 'explorer' as const,
    imageUrl: t.icon_url || undefined,
    holdersCount: parseInt(t.holders_count) || 0,
    totalSupply: parseInt(t.total_supply) || 0,
  }));
}

export function NFTCollectionSelector({
  value,
  onChange,
  minAmount = 1,
  onMinAmountChange,
}: NFTCollectionSelectorProps) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCollection, setSelectedCollection] = useState<CollectionOption | null>(null);

  // Fetch platform collections
  const { data: platformCollections = [], isLoading: platformLoading } = useQuery({
    queryKey: ['platform-collections'],
    queryFn: fetchPlatformCollections,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Search Gravity Explorer
  const { data: explorerCollections = [], isLoading: explorerLoading } = useQuery({
    queryKey: ['explorer-collections', searchQuery],
    queryFn: () => searchGravityCollections(searchQuery),
    enabled: searchQuery.length >= 2,
    staleTime: 30 * 1000, // 30 seconds
  });

  // Load selected collection info if value is set but not in state
  useEffect(() => {
    if (value && !selectedCollection) {
      // Check platform collections first
      const platformMatch = platformCollections.find(
        (c) => c.address.toLowerCase() === value.toLowerCase()
      );
      if (platformMatch) {
        setSelectedCollection(platformMatch);
        return;
      }

      // Fetch from explorer if not found
      getTokenInfo(value).then((tokenInfo) => {
        if (tokenInfo) {
          setSelectedCollection({
            address: tokenInfo.address_hash.toLowerCase(),
            name: tokenInfo.name || 'Unknown Collection',
            symbol: tokenInfo.symbol || '???',
            source: 'explorer',
            imageUrl: tokenInfo.icon_url || undefined,
            holdersCount: parseInt(tokenInfo.holders_count) || 0,
            totalSupply: parseInt(tokenInfo.total_supply) || 0,
          });
        }
      });
    }
  }, [value, platformCollections, selectedCollection]);

  // Filter platform collections by search
  const filteredPlatformCollections = useMemo(() => {
    if (!searchQuery) return platformCollections;
    const query = searchQuery.toLowerCase();
    return platformCollections.filter(
      (c) =>
        c.name.toLowerCase().includes(query) ||
        c.symbol.toLowerCase().includes(query) ||
        c.address.includes(query)
    );
  }, [platformCollections, searchQuery]);

  // Combine and dedupe results
  const allCollections = useMemo(() => {
    const platformAddresses = new Set(platformCollections.map((c) => c.address));
    const uniqueExplorerCollections = explorerCollections.filter(
      (c) => !platformAddresses.has(c.address)
    );
    return {
      platform: filteredPlatformCollections,
      explorer: uniqueExplorerCollections,
    };
  }, [filteredPlatformCollections, explorerCollections, platformCollections]);

  const handleSelect = (collection: CollectionOption) => {
    setSelectedCollection(collection);
    onChange({
      address: collection.address,
      name: collection.name,
      symbol: collection.symbol,
    });
    setOpen(false);
    setSearchQuery('');
  };

  const handleClear = () => {
    setSelectedCollection(null);
    onChange(null);
  };

  const isLoading = platformLoading || explorerLoading;

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label>NFT Collection</Label>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className="w-full justify-between h-auto min-h-10"
            >
              {selectedCollection ? (
                <div className="flex items-center gap-2 text-left">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{selectedCollection.name}</div>
                    <div className="text-xs text-muted-foreground font-mono truncate">
                      {selectedCollection.address}
                    </div>
                  </div>
                  <Badge variant="outline" className="shrink-0">
                    {selectedCollection.source === 'platform' ? (
                      <><Database className="w-3 h-3 mr-1" /> LUMIO</>
                    ) : (
                      <><Globe className="w-3 h-3 mr-1" /> External</>
                    )}
                  </Badge>
                </div>
              ) : (
                <span className="text-muted-foreground">Search collections...</span>
              )}
              <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[400px] p-0" align="start">
            <Command shouldFilter={false}>
              <CommandInput
                placeholder="Search by name or paste address..."
                value={searchQuery}
                onValueChange={setSearchQuery}
              />
              <CommandList>
                {isLoading && (
                  <div className="flex items-center justify-center py-6">
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    <span className="text-sm text-muted-foreground">Searching...</span>
                  </div>
                )}

                {!isLoading && allCollections.platform.length === 0 && allCollections.explorer.length === 0 && (
                  <CommandEmpty>
                    {searchQuery.length < 2 
                      ? 'Type to search collections...'
                      : 'No collections found.'
                    }
                  </CommandEmpty>
                )}

                {/* Platform Collections */}
                {allCollections.platform.length > 0 && (
                  <CommandGroup heading={
                    <div className="flex items-center gap-2">
                      <Database className="w-3 h-3" />
                      <span>LUMIO Platform</span>
                    </div>
                  }>
                    {allCollections.platform.map((collection) => (
                      <CommandItem
                        key={collection.address}
                        value={collection.address}
                        onSelect={() => handleSelect(collection)}
                        className="cursor-pointer"
                      >
                        <div className="flex items-center gap-3 w-full">
                          <div className="w-8 h-8 rounded bg-lumio-primary/10 flex items-center justify-center text-xs font-bold text-lumio-primary">
                            {collection.symbol.slice(0, 2)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-medium truncate">{collection.name}</div>
                            <div className="text-xs text-muted-foreground truncate">
                              {collection.symbol} • {collection.totalSupply || '?'} NFTs
                            </div>
                          </div>
                          {selectedCollection?.address === collection.address && (
                            <Check className="h-4 w-4 text-lumio-primary shrink-0" />
                          )}
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}

                {allCollections.platform.length > 0 && allCollections.explorer.length > 0 && (
                  <CommandSeparator />
                )}

                {/* Explorer Collections */}
                {allCollections.explorer.length > 0 && (
                  <CommandGroup heading={
                    <div className="flex items-center gap-2">
                      <Globe className="w-3 h-3" />
                      <span>Gravity Explorer</span>
                    </div>
                  }>
                    {allCollections.explorer.map((collection) => (
                      <CommandItem
                        key={collection.address}
                        value={collection.address}
                        onSelect={() => handleSelect(collection)}
                        className="cursor-pointer"
                      >
                        <div className="flex items-center gap-3 w-full">
                          {collection.imageUrl ? (
                            <img 
                              src={collection.imageUrl} 
                              alt={collection.name}
                              className="w-8 h-8 rounded object-cover"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded bg-muted flex items-center justify-center text-xs font-bold">
                              {collection.symbol.slice(0, 2)}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="font-medium truncate">{collection.name}</div>
                            <div className="text-xs text-muted-foreground truncate">
                              {collection.holdersCount || 0} holders • {collection.totalSupply || '?'} supply
                            </div>
                          </div>
                          {selectedCollection?.address === collection.address && (
                            <Check className="h-4 w-4 text-lumio-primary shrink-0" />
                          )}
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>

        {selectedCollection && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <a
              href={`https://explorer.gravity.xyz/token/${selectedCollection.address}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 hover:text-lumio-primary transition-colors"
            >
              View on Explorer <ExternalLink className="w-3 h-3" />
            </a>
            <span>•</span>
            <button
              onClick={handleClear}
              className="text-destructive hover:underline"
            >
              Clear selection
            </button>
          </div>
        )}
      </div>

      {/* Minimum Amount */}
      {onMinAmountChange && (
        <div className="space-y-2">
          <Label>Minimum NFTs Required</Label>
          <Input
            type="number"
            min={1}
            value={minAmount}
            onChange={(e) => onMinAmountChange(Math.max(1, parseInt(e.target.value) || 1))}
            className="w-32"
          />
          <p className="text-xs text-muted-foreground">
            User must own at least this many NFTs from the collection
          </p>
        </div>
      )}
    </div>
  );
}

export default NFTCollectionSelector;
