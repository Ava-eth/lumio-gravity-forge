import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Rocket, Package, RefreshCw, Settings } from "lucide-react";
import { useUserContracts } from "@/hooks/useUserContracts";
import { ContractManagementCard } from "@/components/contract/ContractManagementCard";
import { ContractDeploymentInterface } from "@/components/contract/ContractDeploymentInterface";
import { ContractManagement } from "@/components/profile/ContractManagement";
import { useNFTCollectionFactory } from "@/hooks/useNFTCollectionFactory";
import { supabase } from "@/integrations/supabase/client";
import { useWalletNFTs } from "@/hooks/useWalletNFTs";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface DeployedContractsProps {
  walletAddress: string;
}
export function DeployedContracts({
  walletAddress
}: DeployedContractsProps) {
  const [showDeployment, setShowDeployment] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const { toast } = useToast();
  
  const {
    contracts,
    isLoading
  } = useUserContracts();
  
  const { deployedCollections } = useNFTCollectionFactory();

  // Sync deployed contracts from blockchain to database
  const syncContractsFromBlockchain = async () => {
    if (!deployedCollections || deployedCollections.length === 0) {
      toast({
        title: "No Contracts Found",
        description: "No deployed collections found on the blockchain",
      });
      return;
    }

    setIsSyncing(true);
    try {
      // Get user ID from wallet address
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', walletAddress)
        .maybeSingle();

      if (userError || !userData) {
        throw new Error('User not found');
      }

      let syncedCount = 0;
      
      // Check each deployed collection and add if missing
      for (const contractAddress of deployedCollections) {
        const { data: existing } = await supabase
          .from('user_contracts')
          .select('id')
          .eq('contract_address', contractAddress.toLowerCase())
          .maybeSingle();

        if (!existing) {
          // For now, add with default values - user can update later
          // In future, we can read from blockchain using readContract hook
          const { error: insertError } = await supabase
            .from('user_contracts')
            .insert({
              user_id: userData.id,
              contract_address: contractAddress.toLowerCase(),
              contract_name: 'Synced Collection',
              contract_symbol: 'SYNC',
              max_supply: 10000,
              mint_price: 0,
              royalty_fee: 500
            });

          if (!insertError) {
            syncedCount++;
          }
        }
      }

      if (syncedCount > 0) {
        toast({
          title: "✅ Contracts Synced",
          description: `Added ${syncedCount} contract(s) from blockchain`,
        });
        // Refresh the contracts list
        window.location.reload();
      } else {
        toast({
          title: "All Synced",
          description: "All blockchain contracts are already in your profile",
        });
      }
    } catch (error: any) {
      console.error('Sync error:', error);
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync contracts from blockchain",
        variant: "destructive"
      });
    } finally {
      setIsSyncing(false);
    }
  };
  const totalContracts = contracts.length;
  const totalMinted = contracts.reduce((sum, contract) => sum + contract.total_minted, 0);
  const totalNFTsCreated = contracts.reduce((sum, contract) => sum + contract.total_nfts_created, 0);
  if (showDeployment) {
    return <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">Deploy New Contract</h2>
          <Button variant="outline" onClick={() => setShowDeployment(false)}>
            Back to Contracts
          </Button>
        </div>
        <ContractDeploymentInterface />
      </div>;
  }
  if (isLoading) {
    return <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="w-5 h-5" />
            My Contracts
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-muted rounded w-3/4"></div>
            <div className="h-4 bg-muted rounded w-1/2"></div>
            <div className="h-4 bg-muted rounded w-2/3"></div>
          </div>
        </CardContent>
      </Card>;
  }
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Package className="w-6 h-6" />
            My Contracts
          </h2>
          <p className="text-muted-foreground">
            Manage your deployed NFT contracts and track their performance
          </p>
        </div>
        
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            onClick={syncContractsFromBlockchain}
            disabled={isSyncing}
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
            Sync from Blockchain
          </Button>
          <Button onClick={() => setShowDeployment(true)}>
            <Rocket className="w-4 h-4 mr-2" />
            Deploy New Contract
          </Button>
        </div>
      </div>

      {totalContracts > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Contracts</p>
                  <p className="text-2xl font-bold text-primary">{totalContracts}</p>
                </div>
                <Package className="w-8 h-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Minted</p>
                  <p className="text-2xl font-bold text-primary">{totalMinted}</p>
                </div>
                <Rocket className="w-8 h-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">NFTs Created</p>
                  <p className="text-2xl font-bold text-primary">{useWalletNFTs.length}</p>
                </div>
                <Plus className="w-8 h-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {contracts.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <div className="flex flex-col items-center gap-4">
              <div className="p-4 rounded-full bg-muted">
                <Rocket className="w-8 h-8 text-muted-foreground" />
              </div>
              <div>
                <h3 className="text-lg font-semibold mb-2">No Contracts Deployed</h3>
                <p className="text-muted-foreground mb-4">
                  Deploy your first NFT contract to start creating and selling NFTs on Gravity Chain
                </p>
                <Button onClick={() => setShowDeployment(true)}>
                  <Rocket className="w-4 h-4 mr-2" />
                  Deploy Your First Contract
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue="view" className="w-full">
          <TabsList className="grid w-full grid-cols-2 max-w-md">
            <TabsTrigger value="view">
              <Package className="w-4 h-4 mr-2" />
              View Contracts
            </TabsTrigger>
            <TabsTrigger value="manage">
              <Settings className="w-4 h-4 mr-2" />
              Manage Contracts
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="view" className="mt-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
              {contracts.map(contract => (
                <ContractManagementCard 
                  key={contract.contract_id} 
                  contract={contract} 
                  onManage={(address) => {
                    console.log('Manage contract:', address);
                  }} 
                />
              ))}
            </div>
          </TabsContent>
          
          <TabsContent value="manage" className="mt-6">
            <ContractManagement />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}