import { useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useUserContracts, type UserContract } from "@/hooks/useUserContracts";
import {
  Settings,
  Trash2,
  Edit,
  ExternalLink,
  Upload,
  List,
  Shield,
  Database,
  Loader2,
  ArrowLeft,
  Wallet,
  ImageIcon,
} from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { ContractMetadataManager } from "./ContractMetadataManager";
import { ContractWhitelistManager } from "./ContractWhitelistManager";
import { MetadataFolderUpload } from "./MetadataFolderUpload";
import { useSyncMetadata } from "@/hooks/useNFTMetadata";
import { CollectionWithdrawal } from "../contract/CollectionWithdrawal";

export function ContractManagement() {
  const { toast } = useToast();
  const { address } = useWallet();
  const { contracts, isLoading } = useUserContracts();
  const { syncMetadata, isSyncing } = useSyncMetadata();
  const [editingContract, setEditingContract] = useState<UserContract | null>(null);
  const [editForm, setEditForm] = useState({ name: "", symbol: "", display_image: "" });
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedContract, setSelectedContract] = useState<UserContract | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Upload image to Supabase Storage
  const uploadImage = async (file: File): Promise<string> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${crypto.randomUUID()}.${fileExt}`;
    const filePath = `contracts/${fileName}`;
    
    const { error: uploadError } = await supabase.storage
      .from('nft-images')
      .upload(filePath, file);
    
    if (uploadError) throw uploadError;
    
    const { data: { publicUrl } } = supabase.storage
      .from('nft-images')
      .getPublicUrl(filePath);
    
    return publicUrl;
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onload = (e) => {
        setImagePreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEdit = (contract: UserContract) => {
    setEditingContract(contract);
    setEditForm({
      name: contract.contract_name,
      symbol: contract.contract_symbol,
      display_image: contract.display_image || "",
    });
    setImageFile(null);
    setImagePreview(contract.display_image || "");
    setIsDialogOpen(true);
  };

  const handleUpdate = async () => {
    if (!editingContract || !address) return;

    try {
      let finalImageUrl = editForm.display_image;

      // Upload image if file is selected
      if (imageFile) {
        setUploadingImage(true);
        try {
          finalImageUrl = await uploadImage(imageFile);
          setEditForm(prev => ({ ...prev, display_image: finalImageUrl }));
        } catch (error: any) {
          toast({
            title: "Image upload failed",
            description: error.message || "Failed to upload image",
            variant: "destructive",
          });
          setUploadingImage(false);
          return;
        }
        setUploadingImage(false);
      }

      // Get user ID first
      const { data: userData, error: userError } = await supabase
        .from("users")
        .select("id")
        .eq("wallet_address", address.toLowerCase())
        .single();

      let userId = userData?.id;

      if (userError || !userId) {
        // Try to create the user profile if it doesn't exist
        console.log('User not found, attempting to create profile...');
        const displayName = `User ${address.slice(0, 6)}...${address.slice(-4)}`;
        const { data: newUser, error: createError } = await supabase
          .from('users')
          .insert([{
            wallet_address: address.toLowerCase(),
            display_name: displayName,
            bio: '',
            avatar_url: '',
            is_verified_creator: false,
            galxe_passport_verified: false,
            profile_completed: false
          }])
          .select('id')
          .single();
        
        if (createError || !newUser?.id) {
          console.error('Failed to create user profile:', createError);
          throw new Error("User not found. Please try reconnecting your wallet.");
        }
        
        userId = newUser.id;
      }

      const { error } = await supabase
        .from("user_contracts")
        .update({
          contract_name: editForm.name,
          contract_symbol: editForm.symbol,
          display_image: finalImageUrl || null,
          updated_at: new Date().toISOString(),
        })
        .eq("contract_address", editingContract.contract_address)
        .eq("user_id", userId);

      if (error) throw error;

      toast({
        title: "Contract updated",
        description: "Contract details have been updated successfully",
      });

      setIsDialogOpen(false);
      setEditingContract(null);
      setImageFile(null);
      setImagePreview("");
      window.location.reload(); // Refresh to show updates
    } catch (error: any) {
      toast({
        title: "Update failed",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (contractAddress: string) => {
    if (!address) return;

    const confirmed = window.confirm(
      "Are you sure you want to remove this contract from your list? This will only remove it from the database, not from the blockchain.",
    );

    if (!confirmed) return;

    try {
      // Get user ID first
      const { data: userData, error: userError } = await supabase
        .from("users")
        .select("id")
        .eq("wallet_address", address.toLowerCase())
        .single();

      if (userError || !userData?.id) {
        throw new Error("User not found. Please try reconnecting your wallet.");
      }

      const { error } = await supabase
        .from("user_contracts")
        .delete()
        .eq("contract_address", contractAddress)
        .eq("user_id", userData.id);

      if (error) throw error;

      toast({
        title: "Contract removed",
        description: "Contract has been removed from your list",
      });

      window.location.reload(); // Refresh to show updates
    } catch (error: any) {
      toast({
        title: "Delete failed",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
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
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Manage Contracts
          </CardTitle>
          <Button
            onClick={() => {
              contracts.forEach((contract) => {
                syncMetadata(contract.contract_address);
              });
            }}
            disabled={isSyncing || contracts.length === 0}
            size="sm"
          >
            {isSyncing ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Syncing...
              </>
            ) : (
              <>
                <Database className="h-4 w-4 mr-2" />
                Sync All Metadata
              </>
            )}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="list" className="w-full">
          <TabsList className="grid w-full grid-cols-4 mb-4">
            <TabsTrigger value="list" className="flex items-center gap-2">
              <List className="w-4 h-4" />
              Contract List
            </TabsTrigger>
            <TabsTrigger value="upload" className="flex items-center gap-2">
              <Upload className="w-4 h-4" />
              Upload Metadata
            </TabsTrigger>
            <TabsTrigger value="whitelist" className="flex items-center gap-2">
              <Shield className="w-4 h-4" />
              Whitelist
            </TabsTrigger>
            <TabsTrigger value="funds" className="flex items-center gap-2">
              <Wallet className="w-4 h-4" />
              Funds
            </TabsTrigger>
          </TabsList>

          {/* Contract List Tab */}
          <TabsContent value="list" className="space-y-4">
            {contracts.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">No contracts found</div>
            ) : (
              contracts.map((contract) => (
                <div
                  key={contract.contract_address}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold">{contract.contract_name}</h3>
                      <Badge variant="secondary">{contract.contract_symbol}</Badge>
                      {contract.is_verified && (
                        <Badge variant="default" className="text-xs">
                          Verified
                        </Badge>
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground space-y-1">
                      <div className="flex items-center gap-2">
                        <code className="text-xs">{contract.contract_address}</code>
                        <a
                          href={`${(contract as any).chain_id === 8453 ? 'https://basescan.org' : (contract as any).chain_id === 143 ? 'https://explorer.monad.xyz' : 'https://explorer.gravity.xyz'}/address/${contract.contract_address}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div>
                        Minted: {contract.total_minted} / {contract.max_supply}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleEdit(contract)}>
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleDelete(contract.contract_address)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </TabsContent>

          {/* Upload Metadata Tab */}
          <TabsContent value="upload" className="space-y-4">
            {contracts.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">No contracts found. Deploy a contract first.</div>
            ) : selectedContract ? (
              // Show selected collection's upload form
              <div className="space-y-4">
                <Button variant="outline" size="sm" onClick={() => setSelectedContract(null)} className="mb-4">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Collections
                </Button>
                <div className="space-y-4">
                  <MetadataFolderUpload
                    contractAddress={selectedContract.contract_address}
                    contractName={selectedContract.contract_name}
                  />
                  <ContractMetadataManager
                    contractAddress={selectedContract.contract_address}
                    contractName={selectedContract.contract_name}
                  />
                </div>
              </div>
            ) : (
              // Show collection selection cards
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {contracts.map((contract) => (
                  <Card
                    key={contract.contract_address}
                    className="cursor-pointer hover:border-primary transition-colors"
                    onClick={() => setSelectedContract(contract)}
                  >
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Database className="w-5 h-5 text-primary" />
                        {contract.contract_name}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground">Contract Address</p>
                        <p className="text-sm font-mono break-all">{contract.contract_address}</p>
                      </div>
                      <Badge variant="secondary">{contract.contract_symbol}</Badge>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="whitelist">
            {contracts.map((contract) => (
              <ContractWhitelistManager
                key={contract.contract_address}
                contractAddress={contract.contract_address}
                contractName={contract.contract_name}
              />
            ))}
          </TabsContent>

          {/* Funds Tab - Withdraw from individual collections */}
          <TabsContent value="funds" className="space-y-4">
            {contracts.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No contracts found. Deploy a contract first.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {contracts.map((contract) => (
                  <CollectionWithdrawal
                    key={contract.contract_address}
                    contractAddress={contract.contract_address}
                    collectionName={contract.contract_name}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Edit Dialog */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Contract Details</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="contract-name">Contract Name</Label>
                <Input
                  id="contract-name"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  placeholder="My Collection"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contract-symbol">Symbol</Label>
                <Input
                  id="contract-symbol"
                  value={editForm.symbol}
                  onChange={(e) => setEditForm({ ...editForm, symbol: e.target.value })}
                  placeholder="MYC"
                  maxLength={10}
                />
              </div>
              <div className="space-y-2">
                <Label>Display Image</Label>
                
                {/* Image Preview */}
                {(imagePreview || editForm.display_image) && (
                  <div className="relative w-full h-32 rounded-lg overflow-hidden border border-border bg-muted">
                    <img
                      src={imagePreview || editForm.display_image}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                
                {/* Upload Button */}
                <div className="flex gap-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImageSelect}
                    accept="image/*"
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1"
                  >
                    <ImageIcon className="w-4 h-4 mr-2" />
                    {imageFile ? "Change Image" : "Upload Image"}
                  </Button>
                  {imageFile && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setImageFile(null);
                        setImagePreview(editingContract?.display_image || "");
                      }}
                    >
                      Clear
                    </Button>
                  )}
                </div>
                
                {/* Or enter URL */}
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="flex-1 border-t border-border"></span>
                  <span>or enter URL</span>
                  <span className="flex-1 border-t border-border"></span>
                </div>
                
                <Input
                  id="display-image"
                  value={editForm.display_image}
                  onChange={(e) => {
                    setEditForm({ ...editForm, display_image: e.target.value });
                    setImageFile(null);
                    setImagePreview(e.target.value);
                  }}
                  placeholder="https://example.com/image.jpg"
                />
                <p className="text-xs text-muted-foreground">
                  This image will appear on Live page, Deployed Contracts, and as Spotlight fallback
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleUpdate} disabled={uploadingImage}>
                  {uploadingImage ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    "Update Contract"
                  )}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
