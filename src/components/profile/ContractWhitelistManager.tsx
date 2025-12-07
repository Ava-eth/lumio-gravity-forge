import { useState, useRef, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from '@/hooks/useWallet';
import { Trash2, Upload, UserPlus, Loader2, Shield, FileUp, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { NFT_COLLECTION_ABI } from '@/config/contracts';

// =============================================
// NOTE: Multicall3 CANNOT be used for owner-restricted functions!
// When Multicall3 calls your contract, msg.sender is Multicall3's address,
// not your wallet. Since updateWhitelist has onlyOwner modifier,
// Multicall3 calls will always fail.
// 
// Solution: Use sequential transactions (one per address)
// =============================================

// =============================================
// TYPES
// =============================================
interface ContractWhitelistManagerProps {
  contractAddress: string;
  contractName: string;
}

interface WhitelistEntry {
  id: string;
  wallet_address: string;
  created_at: string;
}

interface CSVPreview {
  valid: string[];
  invalid: string[];
}

// =============================================
// HELPER FUNCTIONS - Pure functions outside component
// =============================================
function parseCSVAddresses(csvContent: string): CSVPreview {
  const lines = csvContent.split('\n');
  const valid: string[] = [];
  const invalid: string[] = [];

  for (const line of lines) {
    const parts = line.split(',');
    const addr = parts[0].trim();

    // Skip empty lines and header row
    if (!addr || addr.toLowerCase() === 'wallet_address' || addr.toLowerCase() === 'address') {
      continue;
    }

    // Validate Ethereum address format
    if (/^0x[a-fA-F0-9]{40}$/i.test(addr)) {
      const normalizedAddress = addr.toLowerCase();
      // Deduplicate
      if (!valid.includes(normalizedAddress)) {
        valid.push(normalizedAddress);
      }
    } else {
      invalid.push(addr);
    }
  }

  return { valid, invalid };
}

// =============================================
// COMPONENT
// =============================================
export function ContractWhitelistManager({ contractAddress, contractName }: ContractWhitelistManagerProps) {
  // ---- All hooks MUST be at the very top, in consistent order ----
  const toastHook = useToast();
  const walletHook = useWallet();
  const writeContractHook = useWriteContract();
  const txReceiptHook = useWaitForTransactionReceipt({ hash: writeContractHook.data });
  
  // Extract values from hooks
  const toast = toastHook.toast;
  const address = walletHook.address;
  const writeContract = writeContractHook.writeContract;
  const txHash = writeContractHook.data;
  const isTxSuccess = txReceiptHook.isSuccess;

  // ---- Refs ----
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ---- State ----
  const [whitelistAddress, setWhitelistAddress] = useState('');
  const [csvInput, setCsvInput] = useState('');
  const [whitelistedAddresses, setWhitelistedAddresses] = useState<WhitelistEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [csvPreview, setCsvPreview] = useState<CSVPreview | null>(null);
  const [csvFileName, setCsvFileName] = useState('');
  const [bulkProgress, setBulkProgress] = useState({ current: 0, total: 0, synced: 0, failed: 0 });

  // ---- Callbacks ----
  const fetchWhitelist = useCallback(async () => {
    setIsFetching(true);
    try {
      const { data, error } = await supabase
        .from('contract_whitelist')
        .select('*')
        .eq('contract_address', contractAddress.toLowerCase())
        .order('created_at', { ascending: false });

      if (error) throw error;
      setWhitelistedAddresses(data || []);
    } catch (error) {
      console.error('Error fetching whitelist:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch whitelist',
        variant: 'destructive',
      });
    } finally {
      setIsFetching(false);
    }
  }, [contractAddress, toast]);

  // ---- Handler Functions ----
  // V2: True bulk whitelist - updates all addresses in ONE transaction
  // This uses the new bulkUpdateWhitelist() function in V2 NFT Collection contracts
  const bulkWhitelistV2 = useCallback(async (addresses: string[], allowed: boolean) => {
    setBulkProgress({ current: 0, total: addresses.length, synced: 0, failed: 0 });
    
    try {
      // Convert addresses to proper format
      const formattedAddresses = addresses.map(addr => addr as `0x${string}`);
      
      console.log('🔄 Bulk whitelist V2:', {
        contractAddress,
        addressCount: addresses.length,
        allowed,
        addresses: formattedAddresses.slice(0, 5), // Log first 5 for debugging
      });
      
      // Single transaction for ALL addresses
      writeContract({
        address: contractAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        functionName: 'bulkUpdateWhitelist',
        args: [formattedAddresses, allowed],
      } as any);
      
      setBulkProgress({ current: addresses.length, total: addresses.length, synced: addresses.length, failed: 0 });
      return { synced: addresses.length, failed: 0 };
    } catch (error) {
      console.error('Bulk whitelist failed:', error);
      setBulkProgress(prev => ({ ...prev, failed: addresses.length }));
      return { synced: 0, failed: addresses.length };
    }
  }, [contractAddress, writeContract]);

  // Fallback: Sequential bulk whitelist for V1 contracts (one address at a time)
  const bulkWhitelistSequential = useCallback(async (addresses: string[], allowed: boolean) => {
    setBulkProgress({ current: 0, total: addresses.length, synced: 0, failed: 0 });
    
    let synced = 0;
    let failed = 0;
    
    for (let i = 0; i < addresses.length; i++) {
      const addr = addresses[i];
      setBulkProgress(prev => ({ ...prev, current: i + 1 }));
      
      try {
        writeContract({
          address: contractAddress as `0x${string}`,
          abi: NFT_COLLECTION_ABI,
          functionName: 'updateWhitelist',
          args: [addr as `0x${string}`, allowed],
        } as any);
        synced++;
        setBulkProgress(prev => ({ ...prev, synced }));
        
        if (i < addresses.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      } catch (error) {
        console.error(`Failed to whitelist ${addr}:`, error);
        failed++;
        setBulkProgress(prev => ({ ...prev, failed }));
      }
    }
    
    return { synced, failed };
  }, [contractAddress, writeContract]);

  // Single address whitelist update
  const updateSingleWhitelist = useCallback((walletAddress: string, allowed: boolean) => {
    writeContract({
      address: contractAddress as `0x${string}`,
      abi: NFT_COLLECTION_ABI,
      functionName: 'updateWhitelist',
      args: [walletAddress as `0x${string}`, allowed],
    } as any);
  }, [contractAddress, writeContract]);

  const handleCSVFileUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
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
      const parsed = parseCSVAddresses(text);

      setCsvFileName(file.name);
      setCsvPreview(parsed);

      if (parsed.invalid.length > 0) {
        toast({
          title: 'Some invalid addresses found',
          description: `${parsed.valid.length} valid, ${parsed.invalid.length} invalid addresses`,
          variant: 'default',
        });
      } else {
        toast({
          title: 'CSV parsed successfully',
          description: `Found ${parsed.valid.length} valid addresses`,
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
  }, [toast]);

  const importCSVAddresses = useCallback(async () => {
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
        added_by_wallet: address.toLowerCase(),
      }));

      // First, insert to database
      const { error: dbError } = await supabase
        .from('contract_whitelist')
        .insert(records);

      if (dbError) throw dbError;

      // V2: Single transaction for all addresses using bulkUpdateWhitelist
      toast({
        title: 'Syncing to blockchain',
        description: `Adding ${csvPreview.valid.length} addresses in a single transaction...`,
      });

      const { synced, failed } = await bulkWhitelistV2(csvPreview.valid, true);

      toast({
        title: 'Bulk whitelist complete',
        description: `Synced ${synced} addresses to blockchain${failed > 0 ? `, ${failed} failed` : ''}`,
      });

      // Clear preview and file name
      setCsvPreview(null);
      setCsvFileName('');
      fetchWhitelist();
    } catch (error: any) {
      console.error('Error importing CSV addresses:', error);
      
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
      setBulkProgress({ current: 0, total: 0, synced: 0, failed: 0 });
    }
  }, [address, csvPreview, contractAddress, toast, bulkWhitelistV2, fetchWhitelist]);

  const addWhitelistAddress = useCallback(async () => {
    if (!address) {
      toast({
        title: 'Wallet not connected',
        description: 'Please connect your wallet',
        variant: 'destructive',
      });
      return;
    }

    if (!whitelistAddress || !/^0x[a-fA-F0-9]{40}$/.test(whitelistAddress)) {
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
          added_by_wallet: address.toLowerCase(),
        });

      if (error) throw error;

      // Then, add to on-chain whitelist
      try {
        updateSingleWhitelist(whitelistAddress.toLowerCase(), true);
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
  }, [address, whitelistAddress, contractAddress, toast, updateSingleWhitelist, fetchWhitelist]);

  const addBulkAddresses = useCallback(async () => {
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
      .filter(addr => /^0x[a-fA-F0-9]{40}$/.test(addr));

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
        added_by_wallet: address.toLowerCase(),
      }));

      // First, insert to database
      const { error } = await supabase
        .from('contract_whitelist')
        .insert(records);

      if (error) throw error;

      // V2: Single transaction for all addresses using bulkUpdateWhitelist
      toast({
        title: 'Syncing to blockchain',
        description: `Adding ${addresses.length} addresses in a single transaction...`,
      });

      await bulkWhitelistV2(addresses, true);
      setCsvInput('');
      fetchWhitelist();
    } catch (error: any) {
      console.error('Error adding bulk addresses:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to add addresses to whitelist',
        variant: 'destructive',
      });
      setIsLoading(false);
    }
  }, [address, csvInput, contractAddress, toast, bulkWhitelistV2, fetchWhitelist]);

  const removeAddress = useCallback(async (id: string) => {
    setIsLoading(true);
    try {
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
        updateSingleWhitelist(itemToRemove.wallet_address, false);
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
  }, [whitelistedAddresses, toast, updateSingleWhitelist, fetchWhitelist]);

  // ---- Render ----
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
