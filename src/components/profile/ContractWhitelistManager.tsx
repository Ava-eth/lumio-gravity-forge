import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from '@/hooks/useWallet';
import { Trash2, Upload, UserPlus, Loader2, Shield } from 'lucide-react';

interface ContractWhitelistManagerProps {
  contractAddress: string;
  contractName: string;
}

export function ContractWhitelistManager({ contractAddress, contractName }: ContractWhitelistManagerProps) {
  const { toast } = useToast();
  const { address } = useWallet();
  const [whitelistAddress, setWhitelistAddress] = useState('');
  const [csvInput, setCsvInput] = useState('');
  const [whitelistedAddresses, setWhitelistedAddresses] = useState<{ id: string; wallet_address: string; created_at: string }[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(false);

  const fetchWhitelist = async () => {
    setIsFetching(true);
    try {
      const { data, error } = await supabase
        .from('contract_whitelist')
        .select('*')
        .eq('contract_address', contractAddress)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setWhitelistedAddresses(data || []);
    } catch (error: any) {
      console.error('Error fetching whitelist:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch whitelist',
        variant: 'destructive',
      });
    } finally {
      setIsFetching(false);
    }
  };

  const addSingleAddress = async () => {
    if (!address) {
      toast({
        title: 'Wallet not connected',
        description: 'Please connect your wallet',
        variant: 'destructive',
      });
      return;
    }

    if (!whitelistAddress || !whitelistAddress.match(/^0x[a-fA-F0-9]{40}$/)) {
      toast({
        title: 'Invalid address',
        description: 'Please enter a valid Ethereum address',
        variant: 'destructive',
      });
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('contract_whitelist')
        .insert({
          contract_address: contractAddress,
          wallet_address: whitelistAddress.toLowerCase(),
          added_by_wallet: address,
        });

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Address added to whitelist',
      });
      setWhitelistAddress('');
      fetchWhitelist();
    } catch (error: any) {
      console.error('Error adding address:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to add address to whitelist',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const addBulkAddresses = async () => {
    if (!address) {
      toast({
        title: 'Wallet not connected',
        description: 'Please connect your wallet',
        variant: 'destructive',
      });
      return;
    }

    const addresses = csvInput
      .split(/[\n,]/)
      .map(addr => addr.trim().toLowerCase())
      .filter(addr => addr.match(/^0x[a-fA-F0-9]{40}$/));

    if (addresses.length === 0) {
      toast({
        title: 'No valid addresses',
        description: 'Please enter valid Ethereum addresses (comma or newline separated)',
        variant: 'destructive',
      });
      return;
    }

    setIsLoading(true);
    try {
      const records = addresses.map(addr => ({
        contract_address: contractAddress,
        wallet_address: addr,
        added_by_wallet: address,
      }));

      const { error } = await supabase
        .from('contract_whitelist')
        .insert(records);

      if (error) throw error;

      toast({
        title: 'Success',
        description: `Added ${addresses.length} addresses to whitelist`,
      });
      setCsvInput('');
      fetchWhitelist();
    } catch (error: any) {
      console.error('Error adding bulk addresses:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to add addresses to whitelist',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const removeAddress = async (id: string) => {
    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('contract_whitelist')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Address removed from whitelist',
      });
      fetchWhitelist();
    } catch (error: any) {
      console.error('Error removing address:', error);
      toast({
        title: 'Error',
        description: 'Failed to remove address from whitelist',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Whitelist Management: {contractName}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Add Single Address */}
          <div className="space-y-2">
            <Label>Add Single Address</Label>
            <div className="flex gap-2">
              <Input
                placeholder="0x..."
                value={whitelistAddress}
                onChange={(e) => setWhitelistAddress(e.target.value)}
                disabled={isLoading}
              />
              <Button onClick={addSingleAddress} disabled={isLoading}>
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                Add
              </Button>
            </div>
          </div>

          {/* Bulk Add */}
          <div className="space-y-2">
            <Label>Bulk Add (CSV or newline separated)</Label>
            <Textarea
              placeholder="0x123..., 0x456...&#10;0x789..."
              value={csvInput}
              onChange={(e) => setCsvInput(e.target.value)}
              disabled={isLoading}
              rows={4}
            />
            <Button onClick={addBulkAddresses} disabled={isLoading}>
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              Add Bulk Addresses
            </Button>
          </div>

          {/* View Whitelist */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Whitelisted Addresses</Label>
              <Button variant="outline" size="sm" onClick={fetchWhitelist} disabled={isFetching}>
                {isFetching ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Refresh'}
              </Button>
            </div>
            
            {whitelistedAddresses.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                No addresses whitelisted yet
              </p>
            ) : (
              <div className="border rounded-lg divide-y max-h-64 overflow-y-auto">
                {whitelistedAddresses.map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-3">
                    <div className="flex-1">
                      <code className="text-sm">{item.wallet_address}</code>
                      <p className="text-xs text-muted-foreground">
                        Added: {new Date(item.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeAddress(item.id)}
                      disabled={isLoading}
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
            
            {whitelistedAddresses.length > 0 && (
              <Badge variant="secondary" className="mt-2">
                Total: {whitelistedAddresses.length} addresses
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}