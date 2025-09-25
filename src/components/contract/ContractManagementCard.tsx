import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { ExternalLink, Copy, Settings, TrendingUp, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { UserContract } from "@/hooks/useUserContracts";
import { supabase } from "@/integrations/supabase/client";

interface ContractManagementCardProps {
  contract: UserContract;
  onManage?: (contractAddress: string) => void;
  onDelete?: (contractId: string) => void;
}

export function ContractManagementCard({ contract, onManage, onDelete }: ContractManagementCardProps) {
  const { toast } = useToast();

  const copyAddress = () => {
    navigator.clipboard.writeText(contract.contract_address);
    toast({
      title: "Copied!",
      description: "Contract address copied to clipboard"
    });
  };

  const viewOnExplorer = () => {
    window.open(`https://explorer.gravity.xyz/address/${contract.contract_address}`, '_blank');
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const handleDelete = async () => {
    try {
      const { error } = await supabase
        .from('user_contracts')
        .delete()
        .eq('id', contract.contract_id);

      if (error) throw error;

      toast({
        title: "Contract Deleted",
        description: "Contract has been removed from your dashboard",
      });

      onDelete?.(contract.contract_id);
    } catch (error) {
      console.error('Error deleting contract:', error);
      toast({
        title: "Error",
        description: "Failed to delete contract. Please try again.",
        variant: "destructive",
      });
    }
  };

  const mintingProgress = contract.max_supply > 0
    ? (contract.total_minted / contract.max_supply) * 100 
    : 0;

  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              {contract.contract_name}
              {contract.is_verified && (
                <Badge variant="default" className="text-xs">
                  Verified
                </Badge>
              )}
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              {contract.contract_symbol} • Deployed {formatDate(contract.deployed_at)}
            </p>
          </div>
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={copyAddress}
              className="h-8 w-8 p-0"
            >
              <Copy className="w-3 h-3" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={viewOnExplorer}
              className="h-8 w-8 p-0"
            >
              <ExternalLink className="w-3 h-3" />
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0 text-red-500 hover:text-red-600"
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete Contract</AlertDialogTitle>
                  <AlertDialogDescription>
                    Are you sure you want to remove this contract from your dashboard? This will only remove it from your view - the contract will remain deployed on the blockchain.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction 
                    onClick={handleDelete}
                    className="bg-red-500 hover:bg-red-600"
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-muted/30 p-3 rounded-lg">
            <div className="text-lg font-semibold text-primary">
              {contract.total_minted}
            </div>
            <div className="text-xs text-muted-foreground">
              Minted / {contract.max_supply}
            </div>
            <div className="w-full bg-background rounded-full h-1.5 mt-2">
              <div 
                className="bg-primary h-1.5 rounded-full transition-all duration-300"
                style={{ width: `${Math.min(mintingProgress, 100)}%` }}
              />
            </div>
          </div>

          <div className="bg-muted/30 p-3 rounded-lg">
            <div className="text-lg font-semibold text-primary">
              {contract.total_nfts_created}
            </div>
            <div className="text-xs text-muted-foreground">
              NFTs Created
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Mint Price:</span>
          <span className="font-medium">{contract.mint_price}G</span>
        </div>

        <div className="pt-2 border-t">
          <div className="text-xs text-muted-foreground mb-2">Contract Address</div>
          <code className="text-xs bg-muted p-2 rounded block w-full break-all">
            {contract.contract_address}
          </code>
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => onManage?.(contract.contract_address)}
          >
            <Settings className="w-3 h-3 mr-1" />
            Manage
          </Button>
          <Button
            variant="default"
            size="sm"
            className="flex-1"
            onClick={() => window.location.href = `/create?contract=${contract.contract_address}`}
          >
            <TrendingUp className="w-3 h-3 mr-1" />
            Mint NFTs
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}