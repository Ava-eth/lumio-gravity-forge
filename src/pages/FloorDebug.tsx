import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * Debug page to diagnose floor price issues on homepage
 * Access at /floor-debug
 */
export default function FloorDebug() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function diagnose() {
      try {
        setLoading(true);

        // 1. Get collections with hot_priority set
        const { data: hotPriority, error: hotError } = await supabase
          .from('user_contracts')
          .select('contract_address, collection_name, hot_priority')
          .not('hot_priority', 'is', null)
          .order('hot_priority', { ascending: true })
          .limit(10);

        if (hotError) throw hotError;

        // 2. Check if these are in marketplace_collections with correct collection_type
        const hotAddresses = hotPriority?.map((c: any) => c.contract_address.toLowerCase()) || [];
        
        const { data: mcData, error: mcError } = await supabase
          .from('marketplace_collections')
          .select('collection_address, collection_name, floor_price, collection_type, total_volume')
          .in('collection_address', hotAddresses);

        if (mcError) throw mcError;

        // 3. Check marketplace_items for active listings for these collections
        // NOTE: marketplace_items uses "contract_address", not "collection_address"
        const { data: listings, error: listError } = await supabase
          .from('marketplace_items')
          .select('contract_address, price, is_active, token_id')
          .in('contract_address', hotAddresses)
          .eq('is_active', true)
          .order('price', { ascending: true })
          .limit(100);

        if (listError) throw listError;

        // Group listings by collection
        const listingsByCollection: Record<string, any[]> = {};
        listings?.forEach(l => {
          const addr = l.contract_address.toLowerCase();
          if (!listingsByCollection[addr]) listingsByCollection[addr] = [];
          listingsByCollection[addr].push(l);
        });

        // 4. Also try uppercase addresses
        const upperAddresses = hotPriority?.map((c: any) => c.contract_address) || [];
        
        const { data: listingsUpper, error: listUpperError } = await supabase
          .from('marketplace_items')
          .select('contract_address, price, is_active, token_id')
          .in('contract_address', upperAddresses)
          .eq('is_active', true)
          .order('price', { ascending: true })
          .limit(100);

        const listingsByCollectionUpper: Record<string, any[]> = {};
        listingsUpper?.forEach(l => {
          const addr = l.contract_address;
          if (!listingsByCollectionUpper[addr]) listingsByCollectionUpper[addr] = [];
          listingsByCollectionUpper[addr].push(l);
        });

        // 5. Get sample of ALL listings from marketplace_items
        const { data: allListings } = await supabase
          .from('marketplace_items')
          .select('contract_address, price, is_active, token_id')
          .eq('is_active', true)
          .limit(50);

        // Get unique collection addresses from listings
        const uniqueCollections = new Set(allListings?.map(l => l.contract_address));

        // 6. Check all collection types
        const { data: allMC } = await supabase
          .from('marketplace_collections')
          .select('collection_address, collection_name, collection_type, floor_price')
          .limit(50);

        const typeCounts: Record<string, number> = {};
        allMC?.forEach(c => {
          const type = c.collection_type || 'null';
          typeCounts[type] = (typeCounts[type] || 0) + 1;
        });

        setData({
          hotPriority,
          marketplaceCollections: mcData,
          listingsByCollectionLower: listingsByCollection,
          listingsByCollectionUpper: listingsByCollectionUpper,
          allActiveListingsCount: allListings?.length || 0,
          uniqueCollectionsInListings: Array.from(uniqueCollections),
          collectionTypeCounts: typeCounts,
          sampleCollections: allMC?.slice(0, 10),
        });

      } catch (err: any) {
        setError(err.message || 'Unknown error');
      } finally {
        setLoading(false);
      }
    }

    diagnose();
  }, []);

  if (loading) return <div className="p-8">Loading diagnostics...</div>;
  if (error) return <div className="p-8 text-red-500">Error: {error}</div>;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <h1 className="text-3xl font-bold">Floor Price Debug</h1>
      
      <section className="bg-card p-6 rounded-lg">
        <h2 className="text-xl font-bold mb-4">1. Hot Priority Collections (from user_contracts)</h2>
        <pre className="text-xs overflow-auto max-h-64 bg-muted p-4 rounded">
          {JSON.stringify(data.hotPriority, null, 2)}
        </pre>
      </section>

      <section className="bg-card p-6 rounded-lg">
        <h2 className="text-xl font-bold mb-4">2. Same Collections in marketplace_collections</h2>
        <p className="text-sm text-muted-foreground mb-2">
          Check: Does collection_type = 'lumio_factory'? Is floor_price 0?
        </p>
        <pre className="text-xs overflow-auto max-h-64 bg-muted p-4 rounded">
          {JSON.stringify(data.marketplaceCollections, null, 2)}
        </pre>
      </section>

      <section className="bg-card p-6 rounded-lg">
        <h2 className="text-xl font-bold mb-4">3. Active Listings (lowercase query)</h2>
        <p className="text-sm text-muted-foreground mb-2">
          Count: {Object.values(data.listingsByCollectionLower).flat().length}
        </p>
        <pre className="text-xs overflow-auto max-h-64 bg-muted p-4 rounded">
          {JSON.stringify(data.listingsByCollectionLower, null, 2)}
        </pre>
      </section>

      <section className="bg-card p-6 rounded-lg">
        <h2 className="text-xl font-bold mb-4">4. Active Listings (original case query)</h2>
        <p className="text-sm text-muted-foreground mb-2">
          Count: {Object.values(data.listingsByCollectionUpper).flat().length}
        </p>
        <pre className="text-xs overflow-auto max-h-64 bg-muted p-4 rounded">
          {JSON.stringify(data.listingsByCollectionUpper, null, 2)}
        </pre>
      </section>

      <section className="bg-card p-6 rounded-lg">
        <h2 className="text-xl font-bold mb-4">5. All Active Listings Summary</h2>
        <p className="text-sm mb-2">Total active listings: {data.allActiveListingsCount}</p>
        <p className="text-sm mb-2">Unique collections with listings:</p>
        <pre className="text-xs overflow-auto max-h-32 bg-muted p-4 rounded">
          {JSON.stringify(data.uniqueCollectionsInListings, null, 2)}
        </pre>
      </section>

      <section className="bg-card p-6 rounded-lg">
        <h2 className="text-xl font-bold mb-4">6. Collection Type Distribution</h2>
        <pre className="text-xs overflow-auto max-h-32 bg-muted p-4 rounded">
          {JSON.stringify(data.collectionTypeCounts, null, 2)}
        </pre>
      </section>

      <section className="bg-card p-6 rounded-lg">
        <h2 className="text-xl font-bold mb-4">7. Sample Collections from marketplace_collections</h2>
        <pre className="text-xs overflow-auto max-h-64 bg-muted p-4 rounded">
          {JSON.stringify(data.sampleCollections, null, 2)}
        </pre>
      </section>
    </div>
  );
}
