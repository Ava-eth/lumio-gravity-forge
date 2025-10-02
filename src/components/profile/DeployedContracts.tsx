import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Package, Rocket, Plus } from "lucide-react";
import { useUserContracts } from "@/hooks/useUserContracts";
import { ContractManagementCard } from "@/components/contract/ContractManagementCard";
import { ContractDeploymentInterface } from "@/components/contract/ContractDeploymentInterface";

interface DeployedContractsProps {
  walletAddress: string;
}

export function DeployedContracts({ walletAddress }: DeployedContractsProps) {
  const [showDeployment, setShowDeployment] = useState(false);
  const { contracts, isLoading } = useUserContracts(walletAddress);

  // ✅ Safer calculations with fallback values
  const totalContracts = contracts.length;
  const totalMinted = contracts.reduce(
    (sum, c) => sum + (c.totalSupply ?? c.total_minted ?? 0),
    0
  );
  const totalNFTsCreated = contracts.reduce(
    (sum, c) => sum + (c.total_nfts_created ?? 0),
    0
  );

  // ✅ Fix: Back button should actually go back
  if (showDeployment) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">Deploy New Contract</h2>
          <Button variant="outline" onClick={() => setShowDeployment(false)}>
            Back to Contracts
          </Button>
        </div>
        <ContractDeploymentInterface />
      </div>
    );
  }

  if (isLoading) {
    return (
      <Card>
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
      </Card>
    );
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
        <Button onClick={() => setShowDeployment(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Deploy New
        </Button>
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
                  <p className="text-2xl font-bold text-primary">{totalNFTsCreated}</p>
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
                  Deploy your first NFT contract to start creating and selling NFTs on
                  Gravity Chain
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {contracts.map((contract) => (
            <ContractManagementCard
              key={contract.contract_id ?? contract.contractAddress}
              contract={contract}
              onManage={(address) => {
                console.log("Manage contract:", address);
                // TODO: Open contract management modal
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
