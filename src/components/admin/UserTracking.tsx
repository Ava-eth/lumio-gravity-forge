import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  Download, 
  RefreshCw, 
  Search,
  Package,
  Sparkles,
  ListPlus,
  ShoppingCart,
  DollarSign,
  Gavel
} from 'lucide-react';
import { useUserTracking } from '@/hooks/useUserTracking';
import { exportWalletAddressesCSV } from '@/lib/csv-export';
import CollectionsTab from './user-tracking/CollectionsTab';
import MintsTab from './user-tracking/MintsTab';
import ListingsTab from './user-tracking/ListingsTab';
import PurchasesTab from './user-tracking/PurchasesTab';
import SalesTab from './user-tracking/SalesTab';
import AuctionsTab from './user-tracking/AuctionsTab';

export default function UserTracking() {
  const [activeTab, setActiveTab] = useState('collections');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(0);
  const pageSize = 50;

  const { trackingData, isLoading, error, refetch } = useUserTracking({
    limit: pageSize,
    offset: currentPage * pageSize,
    search: searchQuery || null,
    enabled: true
  });

  const handleExport = () => {
    if (!trackingData || trackingData.length === 0) {
      alert('No data to export');
      return;
    }

    // Filter users based on active tab
    let filteredData = trackingData;
    switch (activeTab) {
      case 'collections':
        filteredData = trackingData.filter(user => user.total_collections_deployed > 0);
        break;
      case 'mints':
        filteredData = trackingData.filter(user => user.total_mints > 0);
        break;
      case 'listings':
        filteredData = trackingData.filter(user => user.total_listings > 0);
        break;
      case 'purchases':
        filteredData = trackingData.filter(user => user.total_purchases > 0);
        break;
      case 'sales':
        filteredData = trackingData.filter(user => user.total_sales > 0);
        break;
      case 'auctions':
        filteredData = trackingData.filter(user => 
          user.total_auctions_started > 0 || user.total_auctions_won > 0
        );
        break;
    }

    if (filteredData.length === 0) {
      alert(`No users found for ${activeTab}`);
      return;
    }

    const filename = `user-tracking-wallets-${activeTab}-${new Date().toISOString().split('T')[0]}.csv`;
    exportWalletAddressesCSV(filteredData, filename);
  };

  const handleRefresh = () => {
    refetch();
  };

  const handleSearch = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(0); // Reset to first page on new search
  };

  // Calculate summary stats
  const totalUsers = trackingData?.length || 0;
  const totalCollections = trackingData?.reduce((sum, user) => sum + user.total_collections_deployed, 0) || 0;
  const totalMints = trackingData?.reduce((sum, user) => sum + user.total_mints, 0) || 0;
  const totalListings = trackingData?.reduce((sum, user) => sum + user.total_listings, 0) || 0;
  const totalPurchases = trackingData?.reduce((sum, user) => sum + user.total_purchases, 0) || 0;
  const totalSales = trackingData?.reduce((sum, user) => sum + user.total_sales, 0) || 0;
  const totalAuctions = trackingData?.reduce((sum, user) => sum + user.total_auctions_started, 0) || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">User Tracking</h1>
          <p className="text-muted-foreground mt-1">
            Monitor activity of Galxe campaign participants and private marketplace testers
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={handleRefresh} variant="outline" disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button onClick={handleExport} variant="outline" disabled={isLoading || !trackingData?.length}>
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Users</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalUsers}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Collections</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalCollections}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Mints</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalMints}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Listings</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalListings}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Purchases</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalPurchases}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Sales</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalSales}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Auctions</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalAuctions}</div>
          </CardContent>
        </Card>
      </div>

      {/* Search Bar */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <Label htmlFor="search">Search by wallet address or display name</Label>
              <div className="relative mt-1.5">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="search"
                  placeholder="0x... or username"
                  value={searchQuery}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Card>
        <CardContent className="pt-6">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-6">
              <TabsTrigger value="collections" className="flex items-center gap-2">
                <Package className="h-4 w-4" />
                Collections
              </TabsTrigger>
              <TabsTrigger value="mints" className="flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                Mints
              </TabsTrigger>
              <TabsTrigger value="listings" className="flex items-center gap-2">
                <ListPlus className="h-4 w-4" />
                Listings
              </TabsTrigger>
              <TabsTrigger value="purchases" className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4" />
                Buys
              </TabsTrigger>
              <TabsTrigger value="sales" className="flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                Sales
              </TabsTrigger>
              <TabsTrigger value="auctions" className="flex items-center gap-2">
                <Gavel className="h-4 w-4" />
                Auctions
              </TabsTrigger>
            </TabsList>

            <TabsContent value="collections" className="mt-6">
              <CollectionsTab 
                data={trackingData} 
                isLoading={isLoading} 
                error={error}
              />
            </TabsContent>

            <TabsContent value="mints" className="mt-6">
              <MintsTab 
                data={trackingData} 
                isLoading={isLoading} 
                error={error}
              />
            </TabsContent>

            <TabsContent value="listings" className="mt-6">
              <ListingsTab 
                data={trackingData} 
                isLoading={isLoading} 
                error={error}
              />
            </TabsContent>

            <TabsContent value="purchases" className="mt-6">
              <PurchasesTab 
                data={trackingData} 
                isLoading={isLoading} 
                error={error}
              />
            </TabsContent>

            <TabsContent value="sales" className="mt-6">
              <SalesTab 
                data={trackingData} 
                isLoading={isLoading} 
                error={error}
              />
            </TabsContent>

            <TabsContent value="auctions" className="mt-6">
              <AuctionsTab 
                data={trackingData} 
                isLoading={isLoading} 
                error={error}
              />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Pagination */}
      {trackingData && trackingData.length > 0 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            Showing {currentPage * pageSize + 1} - {Math.min((currentPage + 1) * pageSize, totalUsers)} of {totalUsers} users
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(p => Math.max(0, p - 1))}
              disabled={currentPage === 0 || isLoading}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(p => p + 1)}
              disabled={trackingData.length < pageSize || isLoading}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
