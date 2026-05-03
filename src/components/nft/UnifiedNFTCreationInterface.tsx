import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Rocket, History, ExternalLink, Copy, CheckCircle } from "lucide-react";
import { RealContractDeployment } from "@/components/contract/RealContractDeployment";
import { useUserContracts } from "@/hooks/useUserContracts";
import { useWallet } from "@/hooks/useWallet";
import { useUserData, useDeploymentRequirements } from "@/hooks/useUserData";
import { formatGAmount } from "@/hooks/useGTokenPrice";
import { useAccount } from "wagmi";
import { monadChain } from "@/config/chains";
import { toast } from "sonner";

export const UnifiedNFTCreationInterface = () => {
  const { address } = useWallet();
  const { chain } = useAccount();
  const { contracts, isLoading } = useUserContracts();
  const [copiedAddress, setCopiedAddress] = useState<string | null>(null);
  
  const isMonad = chain?.id === monadChain.id;
  const explorerBaseUrl = isMonad ? 'https://monadscan.com' : 'https://explorer.gravity.xyz';
  const currencySymbol = chain?.id === 8453 ? 'ETH' : (isMonad ? 'MON' : 'G');

  // Use unified user data hook with auto-refresh
  const { data: userData } = useUserData(address);
  const { canDeploy: canDeployVerified, requirements } = useDeploymentRequirements(userData);

  const [bypassed, setBypassed] = useState(false);
  useEffect(() => {
    if (!address) { setBypassed(false); return; }
    setBypassed(
      sessionStorage.getItem(`lumio_deploy_unverified_bypass:${address.toLowerCase()}`) === "1"
    );
  }, [address]);

  const canDeploy = canDeployVerified || bypassed;

  const copyAddress = (addr: string) => {
    navigator.clipboard.writeText(addr);
    setCopiedAddress(addr);
    toast.success("Address copied!");
    setTimeout(() => setCopiedAddress(null), 2000);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (!canDeploy) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Rocket className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <h2 className="text-2xl font-bold mb-2">Complete Requirements to Create NFTs</h2>
          <p className="text-muted-foreground mb-4">
            You need to complete your profile and verify your Galxe Passport to create NFTs.
          </p>
          <div className="text-left max-w-sm mx-auto space-y-2 mt-4">
            <p className={requirements.profileComplete ? "text-green-500" : "text-muted-foreground"}>
              {requirements.profileComplete ? "✓" : "○"} Complete your profile
            </p>
            <p className={requirements.passportVerified ? "text-green-500" : "text-muted-foreground"}>
              {requirements.passportVerified ? "✓" : "○"} Verify your Galxe Passport
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-8">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded w-1/2 mx-auto" />
            <div className="h-4 bg-muted rounded w-3/4 mx-auto" />
            <div className="h-32 bg-muted rounded" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Deploy Collection Interface */}
      <div className="space-y-4">
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2">
            <Rocket className="w-6 h-6 text-primary" />
            <h2 className="text-2xl font-bold">Deploy New Collection</h2>
          </div>
          <p className="text-muted-foreground">Create a new NFT collection with public minting capabilities</p>
        </div>
        <RealContractDeployment />
      </div>

      {/* Deployment History */}
      {contracts && contracts.length > 0 && (
        <Accordion type="single" collapsible defaultValue="history" className="border rounded-lg">
          <AccordionItem value="history" className="border-0">
            <AccordionTrigger className="px-4 hover:no-underline">
              <div className="flex items-center gap-2">
                <History className="h-5 w-5 text-primary" />
                <span>Deployment History ({contracts.length} collection{contracts.length !== 1 ? 's' : ''})</span>
              </div>
            </AccordionTrigger>
            <AccordionContent className="px-4 pb-4">
              <div className="space-y-3">
                {contracts.map((contract) => (
                  <div
                    key={contract.contract_id}
                    className="p-4 border rounded-lg bg-card/50 hover:bg-card/80 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold truncate">{contract.contract_name}</h3>
                          <Badge variant="secondary" className="shrink-0">{contract.contract_symbol}</Badge>
                          {contract.is_verified && (
                            <Badge variant="default" className="text-xs shrink-0">
                              <CheckCircle className="w-3 h-3 mr-1" />
                              Verified
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="truncate max-w-[200px]">{contract.contract_address}</span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5"
                            onClick={() => copyAddress(contract.contract_address)}
                          >
                            {copiedAddress === contract.contract_address ? (
                              <CheckCircle className="h-3 w-3 text-green-500" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </Button>
                          <a
                            href={`${explorerBaseUrl}/address/${contract.contract_address}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-primary"
                          >
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                      <div className="flex flex-col sm:items-end gap-1 text-sm shrink-0">
                        <div className="text-muted-foreground">
                          {contract.total_minted} / {contract.max_supply} minted
                        </div>
                        <span className="text-xs text-muted-foreground">
                          Mint Price: {formatGAmount(Number(contract.mint_price) || 0)} {(contract as any).chain_id === monadChain.id ? 'MON' : currencySymbol}
                        </span>
                        {contract.deployed_at && (
                          <span className="text-xs text-muted-foreground">
                            {formatDate(contract.deployed_at)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      )}
    </div>
  );
};
