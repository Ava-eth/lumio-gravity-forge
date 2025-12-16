import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { 
  Users, 
  Search, 
  Upload, 
  Download, 
  Copy, 
  Trash2, 
  UserPlus, 
  AlertCircle,
  CheckCircle2,
  Loader2
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { isAddress, getAddress } from "viem";

interface WhitelistManagerProps {
  collectionAddress: string;
  updateWhitelist: (params: { collectionAddress: string; account: string; allowed: boolean }) => Promise<void>;
  isLoading?: boolean;
}

export function WhitelistManager({ 
  collectionAddress, 
  updateWhitelist,
  isLoading = false
}: WhitelistManagerProps) {
  const { toast } = useToast();
  
  // State
  const [whitelistAddress, setWhitelistAddress] = useState("");
  const [bulkAddresses, setBulkAddresses] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAddresses, setSelectedAddresses] = useState<Set<string>>(new Set());
  const [localWhitelist, setLocalWhitelist] = useState<string[]>([]);
  const [showBulkUpload, setShowBulkUpload] = useState(false);

  // Validate Ethereum address with checksum
  const validateAddress = (address: string): { valid: boolean; checksummed?: string; error?: string } => {
    if (!address) {
      return { valid: false, error: "Address is required" };
    }
    
    if (!isAddress(address)) {
      return { valid: false, error: "Invalid Ethereum address format" };
    }

    try {
      const checksummed = getAddress(address);
      return { valid: true, checksummed };
    } catch (error) {
      return { valid: false, error: "Invalid checksum" };
    }
  };

  // Check for duplicates
  const isDuplicate = (address: string): boolean => {
    const checksummed = validateAddress(address).checksummed;
    if (!checksummed) return false;
    return localWhitelist.some(addr => addr.toLowerCase() === checksummed.toLowerCase());
  };

  // Add single address
  const handleAddAddress = async () => {
    const validation = validateAddress(whitelistAddress);
    
    if (!validation.valid) {
      toast({
        title: "Invalid Address",
        description: validation.error,
        variant: "destructive",
      });
      return;
    }

    if (isDuplicate(validation.checksummed!)) {
      toast({
        title: "Duplicate Address",
        description: "This address is already in the whitelist",
        variant: "destructive",
      });
      return;
    }

    try {
      await updateWhitelist({
        collectionAddress,
        account: validation.checksummed!,
        allowed: true
      });
      
      setLocalWhitelist(prev => [...prev, validation.checksummed!]);
      setWhitelistAddress("");
      
      toast({
        title: "Success",
        description: "Address added to whitelist",
      });
    } catch (error) {
      console.error("Failed to add address:", error);
    }
  };

  // Parse bulk addresses from CSV or newline-separated text
  const parseBulkAddresses = (text: string): string[] => {
    return text
      .split(/[\n,;]/)
      .map(addr => addr.trim())
      .filter(addr => addr.length > 0);
  };

  // Bulk upload with validation
  const handleBulkUpload = async () => {
    const addresses = parseBulkAddresses(bulkAddresses);
    
    if (addresses.length === 0) {
      toast({
        title: "No Addresses",
        description: "Please enter at least one address",
        variant: "destructive",
      });
      return;
    }

    const results = {
      successful: [] as string[],
      duplicates: [] as string[],
      invalid: [] as string[],
    };

    // Validate all addresses first
    const validatedAddresses: string[] = [];
    for (const addr of addresses) {
      const validation = validateAddress(addr);
      
      if (!validation.valid) {
        results.invalid.push(addr);
      } else if (isDuplicate(validation.checksummed!)) {
        results.duplicates.push(validation.checksummed!);
      } else {
        validatedAddresses.push(validation.checksummed!);
      }
    }

    // Add valid addresses to blockchain
    for (const addr of validatedAddresses) {
      try {
        await updateWhitelist({
          collectionAddress,
          account: addr,
          allowed: true
        });
        results.successful.push(addr);
        setLocalWhitelist(prev => [...prev, addr]);
      } catch (error) {
        console.error(`Failed to add ${addr}:`, error);
        results.invalid.push(addr);
      }
    }

    // Show summary
    const messages = [];
    if (results.successful.length > 0) {
      messages.push(`✅ Added ${results.successful.length} address(es)`);
    }
    if (results.duplicates.length > 0) {
      messages.push(`⚠️ ${results.duplicates.length} duplicate(s) skipped`);
    }
    if (results.invalid.length > 0) {
      messages.push(`❌ ${results.invalid.length} invalid address(es)`);
    }

    toast({
      title: "Bulk Upload Complete",
      description: messages.join("\n"),
      variant: results.successful.length > 0 ? "default" : "destructive",
    });

    if (results.successful.length > 0) {
      setBulkAddresses("");
      setShowBulkUpload(false);
    }
  };

  // Remove single address
  const handleRemoveAddress = async (address: string) => {
    try {
      await updateWhitelist({
        collectionAddress,
        account: address,
        allowed: false
      });
      
      setLocalWhitelist(prev => prev.filter(addr => addr.toLowerCase() !== address.toLowerCase()));
      
      toast({
        title: "Success",
        description: "Address removed from whitelist",
      });
    } catch (error) {
      console.error("Failed to remove address:", error);
    }
  };

  // Batch remove selected addresses
  const handleBatchRemove = async () => {
    if (selectedAddresses.size === 0) {
      toast({
        title: "No Selection",
        description: "Please select addresses to remove",
        variant: "destructive",
      });
      return;
    }

    const addresses = Array.from(selectedAddresses);
    let successCount = 0;

    for (const addr of addresses) {
      try {
        await updateWhitelist({
          collectionAddress,
          account: addr,
          allowed: false
        });
        successCount++;
        setLocalWhitelist(prev => prev.filter(a => a.toLowerCase() !== addr.toLowerCase()));
      } catch (error) {
        console.error(`Failed to remove ${addr}:`, error);
      }
    }

    setSelectedAddresses(new Set());

    toast({
      title: "Batch Removal Complete",
      description: `Removed ${successCount} of ${addresses.length} address(es)`,
    });
  };

  // Export to CSV
  const handleExport = () => {
    const csv = localWhitelist.join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `whitelist-${collectionAddress.slice(0, 8)}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    toast({
      title: "Export Complete",
      description: `Exported ${localWhitelist.length} address(es)`,
    });
  };

  // Copy all to clipboard
  const handleCopyAll = () => {
    navigator.clipboard.writeText(localWhitelist.join("\n"));
    toast({
      title: "Copied",
      description: `Copied ${localWhitelist.length} address(es) to clipboard`,
    });
  };

  // Toggle address selection
  const toggleAddressSelection = (address: string) => {
    setSelectedAddresses(prev => {
      const newSet = new Set(prev);
      if (newSet.has(address)) {
        newSet.delete(address);
      } else {
        newSet.add(address);
      }
      return newSet;
    });
  };

  // Select all visible addresses
  const handleSelectAll = () => {
    if (selectedAddresses.size === filteredAddresses.length) {
      setSelectedAddresses(new Set());
    } else {
      setSelectedAddresses(new Set(filteredAddresses));
    }
  };

  // Filter addresses by search query
  const filteredAddresses = useMemo(() => {
    if (!searchQuery) return localWhitelist;
    
    const query = searchQuery.toLowerCase();
    return localWhitelist.filter(addr => 
      addr.toLowerCase().includes(query)
    );
  }, [localWhitelist, searchQuery]);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Whitelist Management
            <Badge variant="secondary">{localWhitelist.length} address(es)</Badge>
          </CardTitle>
          
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyAll}
              disabled={localWhitelist.length === 0}
            >
              <Copy className="w-4 h-4 mr-2" />
              Copy All
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExport}
              disabled={localWhitelist.length === 0}
            >
              <Download className="w-4 h-4 mr-2" />
              Export CSV
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Add Single Address */}
        <div className="space-y-3">
          <Label>Add Single Address</Label>
          <div className="flex gap-2">
            <Input
              placeholder="0x..."
              value={whitelistAddress}
              onChange={e => setWhitelistAddress(e.target.value)}
              className="flex-1"
            />
            <Button 
              onClick={handleAddAddress} 
              disabled={!whitelistAddress || isLoading}
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <UserPlus className="w-4 h-4 mr-2" />
                  Add
                </>
              )}
            </Button>
          </div>
          {whitelistAddress && !validateAddress(whitelistAddress).valid && (
            <div className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="w-4 h-4" />
              Invalid Ethereum address
            </div>
          )}
          {whitelistAddress && validateAddress(whitelistAddress).valid && isDuplicate(whitelistAddress) && (
            <div className="flex items-center gap-2 text-sm text-amber-600">
              <AlertCircle className="w-4 h-4" />
              This address is already whitelisted
            </div>
          )}
        </div>

        <Separator />

        {/* Bulk Upload */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label>Bulk Upload</Label>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowBulkUpload(!showBulkUpload)}
            >
              <Upload className="w-4 h-4 mr-2" />
              {showBulkUpload ? "Hide" : "Show"} Bulk Upload
            </Button>
          </div>

          {showBulkUpload && (
            <div className="space-y-3">
              <Textarea
                placeholder="Paste addresses (one per line, or comma-separated)&#10;0x1234...&#10;0x5678...&#10;0xabcd..."
                value={bulkAddresses}
                onChange={e => setBulkAddresses(e.target.value)}
                rows={6}
                className="font-mono text-sm"
              />
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">
                  {parseBulkAddresses(bulkAddresses).length} address(es) to upload
                </span>
                <Button 
                  onClick={handleBulkUpload}
                  disabled={!bulkAddresses.trim() || isLoading}
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : (
                    <Upload className="w-4 h-4 mr-2" />
                  )}
                  Upload All
                </Button>
              </div>
            </div>
          )}
        </div>

        <Separator />

        {/* Search and List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label>Whitelisted Addresses</Label>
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
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search addresses..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          {localWhitelist.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No addresses whitelisted yet</p>
              <p className="text-sm">Add addresses above to get started</p>
            </div>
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

              <div className="max-h-96 overflow-y-auto space-y-1">
                {filteredAddresses.map((address) => (
                  <div
                    key={address}
                    className="flex items-center gap-2 p-3 rounded-lg border hover:bg-accent transition-colors"
                  >
                    <Checkbox
                      checked={selectedAddresses.has(address)}
                      onCheckedChange={() => toggleAddressSelection(address)}
                    />
                    <code className="flex-1 text-sm font-mono">{address}</code>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveAddress(address)}
                      disabled={isLoading}
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
