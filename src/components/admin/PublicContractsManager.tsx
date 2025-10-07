import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Globe, Lock, AlertCircle, ExternalLink } from 'lucide-react';

interface Contract {
  id: string;
  contract_address: string;
  contract_name: string;
  contract_symbol: string;
  max_supply: number;
  mint_price: number;
  total_minted: number;
  is_public: boolean;
  base_uri: string | null;
  deployed_at: string;
  user_id: string;
}

export function PublicContractsManager() {
  const { toast } = useToast();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);

  useEffect(() => {
    fetchContracts();
  }, []);

  const fetchContracts = async () => {
    try {
      const { data, error } = await supabase
        .from('user_contracts')
        .select('*')
        .order('deployed_at', { ascending: false });

      if (error) throw error;
      setContracts(data || []);
    } catch (error: any) {
      toast({
        title: "Failed to load contracts",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const togglePublicStatus = async (contractId: string, currentStatus: boolean, hasMetadata: boolean) => {
    // Allow contract owners to make contracts public if they have metadata
    if (!hasMetadata && !currentStatus) {
      toast({
        title: "Cannot make contract public",
        description: "This contract needs metadata uploaded before it can be made public",
        variant: "destructive"
      });
      return;
    }

    setUpdating(contractId);
    try {
      const { error } = await supabase
        .from('user_contracts')
        .update({ is_public: !currentStatus })
        .eq('id', contractId);

      if (error) throw error;

      toast({
        title: currentStatus ? "Contract made private" : "Contract made public",
        description: currentStatus 
          ? "Contract removed from live minting" 
          : "Contract is now available for public live minting"
      });

      fetchContracts();
    } catch (error: any) {
      toast({
        title: "Update failed",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setUpdating(null);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="text-center text-muted-foreground">Loading contracts...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Globe className="w-5 h-5" />
          Public Contracts Management
        </CardTitle>
        <CardDescription>
          Make contracts public for live minting by all users (verified and unverified)
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {contracts.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No contracts found
            </div>
          ) : (
            contracts.map((contract) => {
              const hasMetadata = !!contract.base_uri;
              const canBePublic = hasMetadata;
              
              return (
                <div
                  key={contract.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-semibold">{contract.contract_name}</h3>
                      <Badge variant="secondary">{contract.contract_symbol}</Badge>
                      {contract.is_public && (
                        <Badge variant="default" className="flex items-center gap-1">
                          <Globe className="w-3 h-3" />
                          Public
                        </Badge>
                      )}
                      {!hasMetadata && (
                        <Badge variant="outline" className="flex items-center gap-1 text-yellow-600">
                          <AlertCircle className="w-3 h-3" />
                          No Metadata
                        </Badge>
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground space-y-1">
                      <div className="flex items-center gap-2">
                        <code className="text-xs">{contract.contract_address}</code>
                        <a
                          href={`https://explorer.gravity.xyz/address/${contract.contract_address}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div>Minted: {contract.total_minted} / {contract.max_supply}</div>
                      <div>Mint Price: {contract.mint_price} G</div>
                      {hasMetadata && (
                        <div className="text-xs text-green-600">
                          ✓ Metadata uploaded: {contract.base_uri}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <Label htmlFor={`public-${contract.id}`} className="text-sm">
                        {contract.is_public ? 'Public' : 'Private'}
                      </Label>
                      <Switch
                        id={`public-${contract.id}`}
                        checked={contract.is_public}
                        onCheckedChange={() => togglePublicStatus(contract.id, contract.is_public, hasMetadata)}
                        disabled={updating === contract.id || (!hasMetadata && !contract.is_public)}
                      />
                    </div>
                    {contract.is_public ? (
                      <Globe className="w-5 h-5 text-green-600" />
                    ) : (
                      <Lock className="w-5 h-5 text-muted-foreground" />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Info Box */}
        <div className="mt-6 p-4 bg-muted rounded-lg space-y-2">
          <h4 className="font-semibold text-sm">Public Contracts Requirements:</h4>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>✓ Contract must have metadata uploaded to IPFS</li>
            <li>✓ Base URI must be set on the smart contract</li>
            <li>✓ When public, anyone can mint (verified or not)</li>
            <li>✓ Contract owner can toggle public status anytime</li>
            <li>✓ Public contracts appear in Live Minting page</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
