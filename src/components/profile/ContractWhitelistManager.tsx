import { useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from '@/hooks/useWallet';
import { useNFTCollection } from '@/hooks/useNFTCollection';
import { Trash2, Upload, UserPlus, Loader2, Shield, FileUp, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { encodeFunctionData } from 'viem';

interface ContractWhitelistManagerProps {
  contractAddress: string;
  contractName: string;
}

export function ContractWhitelistManager({ contractAddress, contractName }: ContractWhitelistManagerProps) {
  const { toast } = useToast();
  const { address } = useWallet();
  const { updateWhitelist } = useNFTCollection(contractAddress);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [whitelistAddress, setWhitelistAddress] = useState('');
  const [csvInput, setCsvInput] = useState('');
  const [whitelistedAddresses, setWhitelistedAddresses] = useState<{ id: string; wallet_address: string; created_at: string }[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [csvPreview, setCsvPreview] = useState<{ valid: string[]; invalid: string[] } | null>(null);
  const [csvFileName, setCsvFileName] = useState('');

  const fetchWhitelist = async () => {
    setIsFetching(true);
    try {
      const { data, error } = await supabase
        .from('contract_whitelist')
        .select('*')
        .eq('contract_address', contractAddress.toLowerCase())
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

  // Wagmi hooks must be called at top level before any function definitions
  const { writeContract, data: txHash } = useWriteContract();
  const { isSuccess: isTxSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  // Bulk whitelist using Multicall3
  const bulkWhitelistWithMulticall = async (addresses: string[], allowed: boolean): Promise<void> => {
    // Multicall3 constants
    const MULTICALL3_ADDRESS = '0xcA11bde05977b3631167028862bE2a173976CA11';
    const MULTICALL3_ABI = [
      {
        inputs: [
          {
            components: [
              { name: 'target', type: 'address' },
              { name: 'allowFailure', type: 'bool' },
              { name: 'callData', type: 'bytes' }
            ],
            name: 'calls',
            type: 'tuple[]'
          }
        ],
        name: 'aggregate3',
        outputs: [
          {
            components: [
              { name: 'success', type: 'bool' },
              { name: 'returnData', type: 'bytes' }
            ],
            name: 'returnData',
            type: 'tuple[]'
          }
        ],
        stateMutability: 'payable',
        type: 'function'
      }
    ] as const;
    
    // Encode each updateWhitelist call
    const calls = addresses.map((addr) => ({
      target: contractAddress as `0x${string}`,
      allowFailure: false,
      callData: encodeFunctionData({
        abi: [{
          inputs: [
            { name: 'account', type: 'address' },
            { name: 'allowed', type: 'bool' }
          ],
          name: 'updateWhitelist',
          outputs: [],
          stateMutability: 'nonpayable',
          type: 'function'
        }],
        functionName: 'updateWhitelist',
        args: [addr as `0x${string}`, allowed]
      })
    }));

    // Execute multicall
    return new Promise((resolve, reject) => {
      writeContract(
        {
          address: MULTICALL3_ADDRESS as `0x${string}`,
          abi: MULTICALL3_ABI,
          functionName: 'aggregate3',
          args: [calls as any]
        },
        {
          onSuccess: () => {
            // Wait for transaction confirmation
            const checkConfirmation = setInterval(() => {
              if (isTxSuccess) {
                clearInterval(checkConfirmation);
                resolve();
              }
            }, 500);

            // Timeout after 60 seconds
            setTimeout(() => {
              clearInterval(checkConfirmation);
              if (!isTxSuccess) {
                reject(new Error('Transaction confirmation timeout'));
              }
            }, 60000);
          },
          onError: (error) => {
            reject(error);
          }
        }
      );
    });
  };

  // Parse CSV content and validate addresses
  const parseCSVAddresses = (csvContent: string): { valid: string[]; invalid: string[] } => {
    const lines = csvContent.split('\n');
    const valid: string[] = [];
    const invalid: string[] = [];

    lines.forEach((line, index) => {
      // Split by comma and take first value (handles multi-column CSVs)
      const parts = line.split(',');
      const address = parts[0].trim();

      // Skip empty lines and header row
      if (!address || address.toLowerCase() === 'wallet_address' || address.toLowerCase() === 'address') {
        return;
      }

      // Validate Ethereum address format
      if (address.match(/^0x[a-fA-F0-9]{40}$/i)) {
        const normalizedAddress = address.toLowerCase();
        // Deduplicate
        if (!valid.includes(normalizedAddress)) {
          valid.push(normalizedAddress);
        }
      } else {
        invalid.push(address);
      }
    });

    return { valid, invalid };
  };

  // Handle CSV file upload
  const handleCSVFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.name.endsWith('.csv') && file.type !== 'text/csv' && file.type !== 'text/plain') {
      toast({
        title: 'Invalid file type',
        description: 'Please upload a CSV file',
        variant: 'destructive',
      });
      return;
    }

    try {
      const text = await file.text();
      const { valid, invalid } = parseCSVAddresses(text);

      setCsvFileName(file.name);
      setCsvPreview({ valid, invalid });

      if (invalid.length > 0) {
        toast({
          title: 'Some invalid addresses found',
          description: `${valid.length} valid, ${invalid.length} invalid addresses`,
          variant: 'default',
        });
      } else {
        toast({
          title: 'CSV parsed successfully',
          description: `Found ${valid.length} valid addresses`,
        });
      }
    } catch (error) {
      console.error('Error reading CSV file:', error);
      toast({
        title: 'Error reading file',
        description: 'Failed to read CSV file',
        variant: 'destructive',
      });
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Import addresses from CSV preview
  const importCSVAddresses = async () => {
    if (!address || !csvPreview?.valid.length) {
      toast({
        title: 'No valid addresses',
        description: 'Please upload a CSV with valid addresses first',
        variant: 'destructive',
      });
      return;
    }

    setIsLoading(true);
    try {
      const records = csvPreview.valid.map(addr => ({
        contract_address: contractAddress.toLowerCase(),
        wallet_address: addr,
        added_by_wallet: address?.toLowerCase(),
      }));

      // First, insert to database
      const { error: dbError } = await supabase
        .from('contract_whitelist')
        .insert(records);

      if (dbError) throw dbError;

      // Then, add each address to the on-chain whitelist
      // This is critical - without this, addresses won't be able to mint
      let syncedCount = 0;
      let failedCount = 0;
      
      toast({
        title: 'Syncing to blockchain',
        description: `Syncing ${csvPreview.valid.length} addresses to smart contract...`,
      });

      for (let i = 0; i < csvPreview.valid.length; i++) {
        const addr = csvPreview.valid[i];
        try {
          await updateWhitelist({
            collectionAddress: contractAddress,
            account: addr,
            allowed: true
          });
          syncedCount++;
          
          // Small delay to avoid overwhelming the RPC
          await new Promise(resolve => setTimeout(resolve, 150));
        } catch (error) {
          console.error(`Failed to add ${addr} to on-chain whitelist:`, error);
          failedCount++;
        }
      }

      toast({
        title: 'Import complete',
        description: `Added ${csvPreview.valid.length} to database, synced ${syncedCount} to blockchain${failedCount > 0 ? `, ${failedCount} failed` : ''}`,
      });

      // Clear preview and file name
      setCsvPreview(null);
      setCsvFileName('');
      fetchWhitelist();
    } catch (error: any) {
      console.error('Error importing CSV addresses:', error);
      
      // Check for duplicate error
      if (error.code === '23505') {
        toast({
          title: 'Duplicate addresses',
          description: 'Some addresses are already whitelisted',
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Error',
          description: error.message || 'Failed to import addresses from CSV',
          variant: 'destructive',
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const addWhitelistAddress = async () => {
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
      // First, insert to database
      const { error } = await supabase
        .from('contract_whitelist')
        .insert({
          contract_address: contractAddress.toLowerCase(),
          wallet_address: whitelistAddress.toLowerCase(),
          added_by_wallet: address?.toLowerCase(),
        });

      if (error) throw error;

      // Then, add to on-chain whitelist
      try {
        await updateWhitelist({
          collectionAddress: contractAddress,
          account: whitelistAddress.toLowerCase(),
          allowed: true
        });

        toast({
          title: 'Success',
          description: 'Address added to whitelist (database + blockchain)',
        });
      } catch (blockchainError) {
        console.error('Failed to add to blockchain:', blockchainError);
        toast({
          title: 'Partial success',
          description: 'Address added to database but failed to sync to blockchain',
          variant: 'destructive',
        });
      }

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
        contract_address: contractAddress.toLowerCase(),
        wallet_address: addr,
        added_by_wallet: address?.toLowerCase(),
      }));

      // First, insert to database
      const { error } = await supabase
        .from('contract_whitelist')
        .insert(records);

      if (error) throw error;

      // Use Multicall3 for efficient batch on-chain whitelisting
      toast({
        title: 'Syncing to blockchain',
        description: `Syncing ${addresses.length} addresses via Multicall3...`,
      });

      await bulkWhitelistWithMulticall(addresses, true);

      toast({
        title: 'Bulk add complete',
        description: `Successfully added ${addresses.length} addresses to whitelist (1 transaction)`,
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
      // First, get the wallet address before deleting from database
      const itemToRemove = whitelistedAddresses.find(item => item.id === id);
      if (!itemToRemove) {
        throw new Error('Address not found');
      }

      // Delete from database
      const { error } = await supabase
        .from('contract_whitelist')
        .delete()
        .eq('id', id);

      if (error) throw error;

      // Then, remove from on-chain whitelist
      try {
        await updateWhitelist({
          collectionAddress: contractAddress,
          account: itemToRemove.wallet_address,
          allowed: false
        });

        toast({
          title: 'Success',
          description: 'Address removed from whitelist (database + blockchain)',
        });
      } catch (blockchainError) {
        console.error('Failed to remove from blockchain:', blockchainError);
        toast({
          title: 'Partial success',
          description: 'Address removed from database but failed to sync to blockchain',
          variant: 'destructive',
        });
      }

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
              <Button onClick={addWhitelistAddress} disabled={isLoading}>
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                Add
              </Button>
            </div>
          </div>

          {/* CSV File Upload */}
          <div className="space-y-2 p-4 bg-blue-500/5 border border-blue-500/20 rounded-lg">
            <Label>Import from CSV File</Label>
            <div className="flex gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt"
                onChange={handleCSVFileUpload}
                disabled={isLoading}
                className="hidden"
              />
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading}
                className="flex-1"
              >
                <FileUp className="w-4 h-4 mr-2" />
                Choose CSV File
              </Button>
            </div>

            {csvFileName && (
              <div className="p-3 bg-white dark:bg-slate-900 border rounded text-sm">
                <p className="font-medium">Selected: {csvFileName}</p>
              </div>
            )}

            {csvPreview && (
              <div className="space-y-3 p-3 bg-white dark:bg-slate-900 border rounded">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-green-600">{csvPreview.valid.length} Valid Addresses</p>
                    <div className="mt-2 max-h-32 overflow-y-auto">
                      {csvPreview.valid.slice(0, 5).map((addr, i) => (
                        <code key={i} className="text-xs block text-muted-foreground">
                          {addr}
                        </code>
                      ))}
                      {csvPreview.valid.length > 5 && (
                        <p className="text-xs text-muted-foreground mt-1">
                          +{csvPreview.valid.length - 5} more...
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {csvPreview.invalid.length > 0 && (
                  <div className="flex items-start gap-2 pt-2 border-t">
                    <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-amber-600">{csvPreview.invalid.length} Invalid Addresses</p>
                      <div className="mt-2 max-h-20 overflow-y-auto">
                        {csvPreview.invalid.slice(0, 3).map((addr, i) => (
                          <code key={i} className="text-xs block text-muted-foreground">
                            {addr}
                          </code>
                        ))}
                        {csvPreview.invalid.length > 3 && (
                          <p className="text-xs text-muted-foreground mt-1">
                            +{csvPreview.invalid.length - 3} more...
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <Button
                  onClick={importCSVAddresses}
                  disabled={isLoading || !csvPreview.valid.length}
                  className="w-full"
                  variant="default"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Importing...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 mr-2" />
                      Import {csvPreview.valid.length} Addresses
                    </>
                  )}
                </Button>

                <Button
                  onClick={() => setCsvPreview(null)}
                  disabled={isLoading}
                  variant="ghost"
                  className="w-full"
                >
                  Clear
                </Button>
              </div>
            )}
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