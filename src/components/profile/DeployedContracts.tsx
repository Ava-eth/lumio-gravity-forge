import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Plus, 
  Rocket, 
  Package, 
  RefreshCw, 
  ExternalLink,
  Image as ImageIcon,
  ChevronRight
} from "lucide-react";
import { useUserContracts, UserContract } from "@/hooks/useUserContracts";
import { ContractDeploymentInterface } from "@/components/contract/ContractDeploymentInterface";
import { ContractConfigurationPanel } from "./ContractConfigurationPanel";
import { useNFTCollectionFactory } from "@/hooks/useNFTCollectionFactory";
import { useNFTCollectionFactoryV3 } from "@/hooks/useNFTCollectionFactoryV3";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { ChainBadge } from "@/components/ui/chain-badge";
import { getExplorerUrl } from "@/config/chains";
import { monadChain } from "@/config/chains";

interface DeployedContractsProps {
  walletAddress: string;
}

export function DeployedContracts({ walletAddress }: DeployedContractsProps) {
  const [showDeployment, setShowDeployment] = useState(false);
  const [selectedContract, setSelectedContract] = useState<UserContract | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  const { contracts, isLoading } = useUserContracts();
  const { deployedCollections: deployedCollectionsV2 } = useNFTCollectionFactory();
  const { deployedCollections: deployedCollectionsV3 } = useNFTCollectionFactoryV3();

  // Sync deployed contracts from blockchain to database
  // NOTE: deployedCollections returns ALL factory collections, so we must verify ownership
  // Now supports both V2 and V3 factories
  const syncContractsFromBlockchain = async () => {
    const allDeployedCollections = [
      ...(deployedCollectionsV2 || []).map(addr => ({ address: addr, version: 'V2' as const })),
      ...(deployedCollectionsV3 || []).map(addr => ({ address: addr, version: 'V3' as const }))
    ];
    
    if (allDeployedCollections.length === 0) {
      toast({
        title: "No Contracts Found",
        description: "No deployed collections found on the blockchain"
      });
      return;
    }
    setIsSyncing(true);
    try {
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', walletAddress.toLowerCase())
        .maybeSingle();
        
      if (userError || !userData) {
        throw new Error('User not found');
      }
      
      let syncedCount = 0;
      const { ethers } = await import('ethers');
      // Use Gravity RPC as default for sync; individual contracts checked per-chain in loop
      const gravityProvider = new ethers.JsonRpcProvider('https://rpc.gravity.xyz');
      const monadProvider = new ethers.JsonRpcProvider('https://rpc.ankr.com/monad_mainnet/ab7f0177d213b9ffd6ef2613887d334bdd13c1fe64136feeac65857ae3a8cee9');
      
      // Ownable ABI for checking contract owner
      const OWNABLE_ABI = ['function owner() view returns (address)'];

      for (const { address: contractAddress, version: factoryVersion } of allDeployedCollections) {
        try {
          // Check if collection is already in database
          const { data: existing } = await supabase
            .from('user_contracts')
            .select('id')
            .eq('contract_address', contractAddress.toLowerCase())
            .maybeSingle();
            
          if (existing) continue; // Already synced
          
          // Probe both Gravity and Monad to detect the actual chain.
          // V3 factory is deployed on BOTH chains, so factory_version cannot determine chain.
          let provider: any = null;
          let detectedChainId = 1625;
          let owner = '';
          
          for (const candidate of [
            { id: 1625, p: gravityProvider },
            { id: 143, p: monadProvider },
          ]) {
            try {
              const c = new ethers.Contract(contractAddress, OWNABLE_ABI, candidate.p);
              const o = await c.owner();
              if (o && o !== ethers.ZeroAddress) {
                provider = candidate.p;
                detectedChainId = candidate.id;
                owner = o;
                break;
              }
            } catch {
              // Contract doesn't exist on this chain, try next
            }
          }
          
          if (!provider) {
            console.log(`Skipping ${contractAddress} - not found on any supported chain`);
            continue;
          }
          
          // Only sync if the collection owner matches the profile wallet
          if (owner.toLowerCase() !== walletAddress.toLowerCase()) {
            console.log(`Skipping ${contractAddress} - owned by ${owner}, not ${walletAddress}`);
            continue;
          }
          
          // Get collection name and symbol
          const ERC721_ABI = [
            'function name() view returns (string)',
            'function symbol() view returns (string)',
            'function maxSupply() view returns (uint256)',
            'function mintPrice() view returns (uint256)'
          ];
          const nftContract = new ethers.Contract(contractAddress, ERC721_ABI, provider);
          const [name, symbol, maxSupply, mintPrice] = await Promise.all([
            nftContract.name().catch(() => 'Unknown Collection'),
            nftContract.symbol().catch(() => 'UNK'),
            nftContract.maxSupply(),
            nftContract.mintPrice().catch(() => BigInt(0))
          ]);
          
          // V3 collections use phase-based pricing, so mint_price is 0
          const { error: insertError } = await supabase
            .from('user_contracts')
            .insert({
              user_id: userData.id,
              contract_address: contractAddress.toLowerCase(),
              contract_name: name,
              contract_symbol: symbol,
              max_supply: Number(maxSupply),
              mint_price: factoryVersion === 'V3' ? 0 : Number(ethers.formatEther(mintPrice)),
              royalty_fee: 500,
              factory_version: factoryVersion,
              chain_id: detectedChainId
            });
          if (!insertError) {
            syncedCount++;
            console.log(`Synced ${factoryVersion} collection: ${name} (${contractAddress})`);
          }
        } catch (err) {
          console.warn(`Failed to check collection ${contractAddress}:`, err);
        }
      }
      
      if (syncedCount > 0) {
        // Update user's collections_deployed count
        await supabase.rpc('increment_user_collections', {
          user_wallet: walletAddress.toLowerCase()
        });
        
        toast({
          title: "✅ Contracts Synced",
          description: `Added ${syncedCount} contract(s) from blockchain`
        });
        window.location.reload();
      } else {
        toast({
          title: "All Synced",
          description: "All your blockchain contracts are already in your profile"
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

  // Show deployment interface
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

  // Show configuration panel for selected contract
  if (selectedContract) {
    return (
      <ContractConfigurationPanel
        contract={selectedContract}
        onBack={() => setSelectedContract(null)}
      />
    );
  }

  // Loading state
  if (isLoading) {
    return (
      <Card className="bg-transparent border border-border">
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

  // Main contracts list view
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Package className="w-6 h-6" />
            My Contracts
          </h2>
          <p className="text-muted-foreground">
            Manage your deployed NFT contracts
          </p>
        </div>
        
        <div className="flex gap-2">
          <Button variant="outline" onClick={syncContractsFromBlockchain} disabled={isSyncing}>
            <RefreshCw className={`w-4 h-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
            Sync
          </Button>
          <Button onClick={() => setShowDeployment(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Deploy New
          </Button>
        </div>
      </div>

      {/* Stats Summary */}
      {totalContracts > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="bg-transparent border border-border">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Contracts</p>
                  <p className="text-2xl font-bold text-white">{totalContracts}</p>
                </div>
                <Package className="w-8 h-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-transparent border border-border">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Minted</p>
                  <p className="text-2xl font-bold text-white">{totalMinted}</p>
                </div>
                <Rocket className="w-8 h-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Empty State */}
      {contracts.length === 0 ? (
        <Card className="bg-transparent border border-border">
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
        /* Collections List - Grid/Table Format */
        <div className="border border-border rounded-lg overflow-hidden">
          {/* Table Header */}
          <div className="overflow-x-auto">
            <div className="flex items-center p-3 gap-4 border-b border-border bg-transparent min-w-max">
              <div className="flex-[2.5] min-w-[180px]">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Collection</span>
              </div>
              <div className="flex-1 min-w-[80px]">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Symbol</span>
              </div>
              <div className="flex-[1.5] min-w-[100px]">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Minted</span>
              </div>
              <div className="flex-1 min-w-[70px]">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Price</span>
              </div>
              <div className="flex-[1.5] min-w-[120px]">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Status</span>
              </div>
              <div className="flex-1 min-w-[100px] text-right">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Actions</span>
              </div>
            </div>
            
            {/* Table Rows */}
            {contracts.map((contract) => {
              // Trust the chain_id stored at deploy time. V3 factory exists on both
              // Gravity (1625) and Monad (143), so factory_version alone is not enough.
              const effectiveChainId = contract.chain_id ?? 1625;
              const currencyLabel = effectiveChainId === monadChain.id
                ? 'MON'
                : effectiveChainId === 8453
                  ? 'ETH'
                  : 'G';
              return (
              <div 
                key={contract.contract_address} 
                className="flex items-center p-3 gap-4 border-b border-border/50 hover:bg-muted/30 transition-all cursor-pointer group min-w-max"
                onClick={() => setSelectedContract(contract)}
              >
                {/* Collection Name + Image */}
                <div className="flex items-center gap-3 flex-[2.5] min-w-[180px]">
                  {contract.display_image ? (
                    <img 
                      src={contract.display_image} 
                      alt={contract.contract_name}
                      className="w-10 h-10 rounded-md object-cover flex-shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-md bg-muted flex items-center justify-center flex-shrink-0">
                      <ImageIcon className="w-4 h-4 text-muted-foreground" />
                    </div>
                  )}
                  <span className="font-medium text-sm truncate">{contract.contract_name}</span>
                  <ChainBadge chainId={effectiveChainId} size="sm" />
                </div>
                
                {/* Symbol */}
                <div className="flex-1 min-w-[80px]">
                  <Badge variant="secondary" className="text-xs">{contract.contract_symbol}</Badge>
                </div>
                
                {/* Minted */}
                <div className="flex-[1.5] min-w-[100px]">
                  <span className="text-sm text-muted-foreground">{contract.total_minted} / {contract.max_supply}</span>
                </div>
                
                {/* Price */}
                <div className="flex-1 min-w-[70px]">
                  <span className="text-sm font-medium text-foreground">
                    {contract.mint_price} {currencyLabel}
                  </span>
                </div>

                {/* Status */}
                <div className="flex-[1.5] min-w-[120px] flex items-center gap-1">
                  {contract.is_verified && (
                    <Badge variant="default" className="text-xs">Verified</Badge>
                  )}
                  {contract.is_public && (
                    <Badge variant="outline" className="text-xs">Public</Badge>
                  )}
                  {!contract.is_verified && !contract.is_public && (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </div>
                
                {/* Actions */}
                <div className="flex items-center gap-2 flex-1 min-w-[100px] justify-end">
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      const explorerUrl = getExplorerUrl(effectiveChainId, contract.contract_address);
                      window.open(explorerUrl, '_blank');
                    }}
                  >
                    <ExternalLink className="w-4 h-4" />
                  </Button>
                  <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
              </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}