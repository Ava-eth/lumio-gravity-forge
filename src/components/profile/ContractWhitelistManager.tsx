import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from '@/hooks/useWallet';
import { Trash2, Upload, UserPlus, Loader2, Shield, FileUp, AlertCircle, CheckCircle2, Search, Copy, Download } from 'lucide-react';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { NFT_COLLECTION_ABI } from '@/config/contracts';
import { isAddress, getAddress } from 'viem';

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
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAddresses, setSelectedAddresses] = useState<Set<string>>(new Set());
  const [pendingBatchRemove, setPendingBatchRemove] = useState<{ count: number; addresses: string[] } | null>(null);
  const [pendingSingleRemove, setPendingSingleRemove] = useState<{ id: string; address: string } | null>(null);
  const [pendingSingleAdd, setPendingSingleAdd] = useState<{ address: string } | null>(null);
  const [pendingBulkAdd, setPendingBulkAdd] = useState<{ addresses: string[]; source: 'csv' | 'textarea' } | null>(null);

  // ---- Callbacks (defined before useEffect to avoid temporal dead zone) ----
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

  // ---- Effect: Handle transaction success for batch removal ----
  useEffect(() => {
    if (isTxSuccess && pendingBatchRemove) {
      toast({
        title: 'Batch Removal Complete',
        description: `Successfully removed ${pendingBatchRemove.count} address(es) from blockchain`,
      });
      
      setSelectedAddresses(new Set());
      setPendingBatchRemove(null);
      setIsLoading(false);
      fetchWhitelist();
    }
  }, [isTxSuccess, pendingBatchRemove, toast, fetchWhitelist]);

  // ---- Effect: Handle transaction success for single address removal ----
  useEffect(() => {
    if (isTxSuccess && pendingSingleRemove) {
      toast({
        title: 'Success',
        description: 'Address removed from blockchain',
      });
      
      setPendingSingleRemove(null);
      setIsLoading(false);
      fetchWhitelist();
    }
  }, [isTxSuccess, pendingSingleRemove, toast, fetchWhitelist]);

  // ---- Effect: Handle transaction success for single address ADD ----
  useEffect(() => {
    if (isTxSuccess && pendingSingleAdd) {
      // Now safe to insert to database since blockchain tx confirmed
      const insertToDb = async () => {
        try {
          const { error } = await supabase
            .from('contract_whitelist')
            .insert({
              contract_address: contractAddress.toLowerCase(),
              wallet_address: pendingSingleAdd.address.toLowerCase(),
              added_by_wallet: address?.toLowerCase(),
            });

          if (error) {
            console.error('DB insert error:', error);
            toast({
              title: 'Warning',
              description: 'Blockchain updated but database sync failed',
              variant: 'destructive',
            });
          } else {
            toast({
              title: 'Success',
              description: 'Address added to whitelist',
            });
          }
        } catch (err) {
          console.error('DB insert error:', err);
        } finally {
          setPendingSingleAdd(null);
          setIsLoading(false);
          fetchWhitelist();
        }
      };
      insertToDb();
    }
  }, [isTxSuccess, pendingSingleAdd, contractAddress, address, toast, fetchWhitelist]);

  // ---- Effect: Handle transaction success for bulk ADD (CSV or textarea) ----
  useEffect(() => {
    if (isTxSuccess && pendingBulkAdd) {
      // Now safe to insert to database since blockchain tx confirmed
      const insertToDb = async () => {
        try {
          const records = pendingBulkAdd.addresses.map(addr => ({
            contract_address: contractAddress.toLowerCase(),
            wallet_address: addr.toLowerCase(),
            added_by_wallet: address?.toLowerCase(),
          }));

          const { error } = await supabase
            .from('contract_whitelist')
            .insert(records);

          if (error) {
            console.error('DB insert error:', error);
            toast({
              title: 'Warning',
              description: `Blockchain updated but database sync failed for ${pendingBulkAdd.addresses.length} addresses`,
              variant: 'destructive',
            });
          } else {
            toast({
              title: 'Bulk Whitelist Complete',
              description: `Successfully added ${pendingBulkAdd.addresses.length} addresses`,
            });
          }
        } catch (err) {
          console.error('DB insert error:', err);
        } finally {
          if (pendingBulkAdd.source === 'csv') {
            setCsvPreview(null);
            setCsvFileName('');
          } else {
            setCsvInput('');
          }
          setPendingBulkAdd(null);
          setIsLoading(false);
          setBulkProgress({ current: 0, total: 0, synced: 0, failed: 0 });
          fetchWhitelist();
        }
      };
      insertToDb();
    }
  }, [isTxSuccess, pendingBulkAdd, contractAddress, address, toast, fetchWhitelist]);

  // ---- Handler Functions ----
  // V2: True bulk whitelist - updates all addresses in ONE transaction
  // This uses the new bulkUpdateWhitelist() function in V2 NFT Collection contracts
  const bulkWhitelistV2 = useCallback((addresses: string[], allowed: boolean) => {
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
    } catch (error) {
      console.error('Bulk whitelist failed:', error);
      setBulkProgress(prev => ({ ...prev, failed: addresses.length }));
      throw error;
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
      // First, initiate blockchain transaction
      toast({
        title: 'Confirm Transaction',
        description: `Adding ${csvPreview.valid.length} addresses - please confirm in wallet`,
      });

      // Set pending state - DB insert will happen in useEffect after tx confirms
      setPendingBulkAdd({ addresses: csvPreview.valid, source: 'csv' });
      bulkWhitelistV2(csvPreview.valid, true);

      // Note: Don't clear preview here - wait for tx success in useEffect
    } catch (error: any) {
      console.error('Error importing CSV addresses:', error);
      setPendingBulkAdd(null);
      setIsLoading(false);
      setBulkProgress({ current: 0, total: 0, synced: 0, failed: 0 });
      
      toast({
        title: 'Error',
        description: error.message || 'Failed to initiate whitelist transaction',
        variant: 'destructive',
      });
    }
  }, [address, csvPreview, contractAddress, toast, bulkWhitelistV2]);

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
      // First, initiate blockchain transaction
      toast({
        title: 'Confirm Transaction',
        description: 'Please confirm the whitelist transaction in your wallet',
      });

      // Set pending state - DB insert will happen in useEffect after tx confirms
      setPendingSingleAdd({ address: whitelistAddress.toLowerCase() });
      updateSingleWhitelist(whitelistAddress.toLowerCase(), true);
      
      // Clear the input immediately for better UX
      setWhitelistAddress('');
      
      // Note: Don't set isLoading(false) here - useEffect will handle it after tx confirms
    } catch (error: any) {
      console.error('Error adding address:', error);
      setPendingSingleAdd(null);
      setIsLoading(false);
      toast({
        title: 'Error',
        description: error.message || 'Failed to initiate whitelist transaction',
        variant: 'destructive',
      });
    }
  }, [address, whitelistAddress, contractAddress, toast, updateSingleWhitelist]);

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
      // Filter out duplicates - check against existing whitelisted addresses
      const existingAddresses = new Set(whitelistedAddresses.map(item => item.wallet_address.toLowerCase()));
      const newAddresses = addresses.filter(addr => !existingAddresses.has(addr));
      const duplicates = addresses.filter(addr => existingAddresses.has(addr));

      if (newAddresses.length === 0) {
        toast({
          title: 'All duplicates',
          description: `All ${addresses.length} address(es) are already whitelisted`,
          variant: 'destructive',
        });
        setIsLoading(false);
        return;
      }

      // Show duplicates warning if any
      if (duplicates.length > 0) {
        toast({
          title: 'Note',
          description: `Skipping ${duplicates.length} duplicate address(es)`,
        });
      }

      // First, initiate blockchain transaction
      toast({
        title: 'Confirm Transaction',
        description: `Adding ${newAddresses.length} addresses - please confirm in wallet`,
      });

      // Set pending state - DB insert will happen in useEffect after tx confirms
      setPendingBulkAdd({ addresses: newAddresses, source: 'textarea' });
      bulkWhitelistV2(newAddresses, true);

      // Note: Don't clear input or set isLoading(false) here - useEffect handles it after tx confirms
    } catch (error: any) {
      console.error('Error adding bulk addresses:', error);
      setPendingBulkAdd(null);
      setIsLoading(false);
      toast({
        title: 'Error',
        description: error.message || 'Failed to initiate whitelist transaction',
        variant: 'destructive',
      });
    }
  }, [address, csvInput, contractAddress, whitelistedAddresses, toast, bulkWhitelistV2]);

  const removeAddress = useCallback(async (id: string) => {
    setIsLoading(true);
    try {
      const itemToRemove = whitelistedAddresses.find(item => item.id === id);
      if (!itemToRemove) {
        throw new Error('Address not found');
      }

      // Delete from database first
      const { error } = await supabase
        .from('contract_whitelist')
        .delete()
        .eq('id', id);

      if (error) throw error;

      // Then, remove from on-chain whitelist and wait for confirmation
      updateSingleWhitelist(itemToRemove.wallet_address, false);
      
      // Set pending state - useEffect will handle success and call fetchWhitelist
      setPendingSingleRemove({ id, address: itemToRemove.wallet_address });
      
      toast({
        title: 'Transaction Submitted',
        description: 'Please confirm the transaction in your wallet',
      });
    } catch (error: any) {
      console.error('Error removing address:', error);
      toast({
        title: 'Error',
        description: 'Failed to remove address from whitelist',
        variant: 'destructive',
      });
      setIsLoading(false);
      setPendingSingleRemove(null);
    }
  }, [whitelistedAddresses, toast, updateSingleWhitelist]);

  // New helper functions for enhanced features
  const validateAndFormatAddress = (addr: string): { valid: boolean; checksummed?: string; error?: string; isDuplicate?: boolean } => {
    if (!addr) return { valid: false, error: "Address is required" };
    if (!isAddress(addr)) return { valid: false, error: "Invalid Ethereum address format" };
    
    try {
      const checksummed = getAddress(addr);
      const isDuplicate = whitelistedAddresses.some(item => item.wallet_address.toLowerCase() === checksummed.toLowerCase());
      return { valid: true, checksummed, isDuplicate };
    } catch (error) {
      return { valid: false, error: "Invalid checksum" };
    }
  };

  const toggleAddressSelection = (id: string) => {
    setSelectedAddresses(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) newSet.delete(id);
      else newSet.add(id);
      return newSet;
    });
  };

  const handleSelectAll = () => {
    if (selectedAddresses.size === filteredAddresses.length && filteredAddresses.length > 0) {
      setSelectedAddresses(new Set());
    } else {
      setSelectedAddresses(new Set(filteredAddresses.map(item => item.id)));
    }
  };

  const handleBatchRemove = useCallback(async () => {
    if (selectedAddresses.size === 0) {
      toast({
        title: 'No Selection',
        description: 'Please select addresses to remove',
        variant: 'destructive',
      });
      return;
    }

    setIsLoading(true);
    const selectedItems = whitelistedAddresses.filter(item => selectedAddresses.has(item.id));
    const addressesToRemove = selectedItems.map(item => item.wallet_address);

    try {
      // First, delete from database
      const idsToDelete = selectedItems.map(item => item.id);
      const { error: dbError } = await supabase
        .from('contract_whitelist')
        .delete()
        .in('id', idsToDelete);

      if (dbError) throw dbError;

      // Store pending batch remove info
      setPendingBatchRemove({ count: addressesToRemove.length, addresses: addressesToRemove });

      // Then, remove from blockchain in a SINGLE transaction using bulkUpdateWhitelist
      toast({
        title: 'Transaction pending',
        description: `Please sign the transaction to remove ${addressesToRemove.length} addresses from blockchain...`,
      });

      bulkWhitelistV2(addressesToRemove, false);
      
      // Transaction success will be handled by useEffect watching isTxSuccess
    } catch (error: any) {
      console.error('Batch removal failed:', error);
      setPendingBatchRemove(null);
      setIsLoading(false);
      toast({
        title: 'Error',
        description: error.message || 'Failed to remove addresses',
        variant: 'destructive',
      });
    }
  }, [selectedAddresses, whitelistedAddresses, bulkWhitelistV2, toast]);

  const handleExport = () => {
    const csv = whitelistedAddresses.map(item => item.wallet_address).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `whitelist-${contractAddress.slice(0, 8)}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    toast({
      title: "Export Complete",
      description: `Exported ${whitelistedAddresses.length} address(es)`,
    });
  };

  const handleCopyAll = () => {
    const addresses = whitelistedAddresses.map(item => item.wallet_address).join("\n");
    navigator.clipboard.writeText(addresses);
    toast({
      title: "Copied",
      description: `Copied ${whitelistedAddresses.length} address(es) to clipboard`,
    });
  };

  // Filter addresses by search query
  const filteredAddresses = useMemo(() => {
    if (!searchQuery) return whitelistedAddresses;
    const query = searchQuery.toLowerCase();
    return whitelistedAddresses.filter(item => 
      item.wallet_address.toLowerCase().includes(query)
    );
  }, [whitelistedAddresses, searchQuery]);

  // Check for duplicate when adding single address
  const addressValidation = useMemo(() => {
    if (!whitelistAddress) return null;
    return validateAndFormatAddress(whitelistAddress);
  }, [whitelistAddress, whitelistedAddresses]);

  // ---- Render ----
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5" />
              Whitelist Management: {contractName}
              <Badge variant="secondary">{whitelistedAddresses.length} address(es)</Badge>
            </CardTitle>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyAll}
                disabled={whitelistedAddresses.length === 0}
              >
                <Copy className="w-4 h-4 mr-2" />
                Copy All
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExport}
                disabled={whitelistedAddresses.length === 0}
              >
                <Download className="w-4 h-4 mr-2" />
                Export CSV
              </Button>
            </div>
          </div>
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
              <Button onClick={addWhitelistAddress} disabled={isLoading || !whitelistAddress || addressValidation?.isDuplicate || !addressValidation?.valid}>
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                Add
              </Button>
            </div>
            {addressValidation && !addressValidation.valid && (
              <div className="flex items-center gap-2 text-sm text-destructive">
                <AlertCircle className="w-4 h-4" />
                {addressValidation.error}
              </div>
            )}
            {addressValidation?.isDuplicate && (
              <div className="flex items-center gap-2 text-sm text-amber-600">
                <AlertCircle className="w-4 h-4" />
                This address is already whitelisted
              </div>
            )}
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
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Whitelisted Addresses</Label>
              <div className="flex gap-2">
                {selectedAddresses.size > 0 && (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleBatchRemove}
                    disabled={isLoading}
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Remove Selected ({selectedAddresses.size})
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={fetchWhitelist} disabled={isFetching}>
                  {isFetching ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Refresh'}
                </Button>
              </div>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search addresses..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            
            {whitelistedAddresses.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                No addresses whitelisted yet
              </p>
            ) : filteredAddresses.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Search className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No addresses match your search</p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2 p-2 border-b">
                  <Checkbox
                    checked={selectedAddresses.size === filteredAddresses.length && filteredAddresses.length > 0}
                    onCheckedChange={handleSelectAll}
                  />
                  <span className="text-sm font-medium">
                    Select All ({filteredAddresses.length})
                  </span>
                </div>

                <div className="border rounded-lg divide-y max-h-96 overflow-y-auto">
                  {filteredAddresses.map((item) => (
                    <div key={item.id} className="flex items-center gap-2 p-3 hover:bg-accent transition-colors">
                      <Checkbox
                        checked={selectedAddresses.has(item.id)}
                        onCheckedChange={() => toggleAddressSelection(item.id)}
                      />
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
              </div>
            )}
            
            {whitelistedAddresses.length > 0 && (
              <Badge variant="secondary" className="mt-2">
                Total: {whitelistedAddresses.length} addresses
                {searchQuery && ` (${filteredAddresses.length} shown)`}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
