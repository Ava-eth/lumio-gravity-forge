import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { useRealNFTMinting } from '@/hooks/useRealNFTMinting';
import { useCollectionData } from '@/hooks/useCollectionData';
import { useCanWalletMint, useIncrementMintCount } from '@/hooks/useMintLimit';
import { useWallet } from '@/hooks/useWallet';
import IPFSService, { type NFTMetadata } from '@/services/ipfs';
import { Upload, FileImage, Trash2, Loader2, CheckCircle, AlertCircle, Palette, Tag } from 'lucide-react';

interface NFTAttribute {
  trait_type: string;
  value: string;
}

interface NFTTag {
  id: string;
  label: string;
  color: string;
  icon: string;
}

const NFT_CATEGORIES: NFTTag[] = [
  { id: 'live', label: 'LIVE', color: 'bg-red-500', icon: '🔴' },
  { id: 'digital-art', label: 'Digital Art', color: 'bg-purple-500', icon: '🎨' },
  { id: 'photography', label: 'Photography', color: 'bg-blue-500', icon: '📷' },
  { id: '3d-art', label: '3D Art', color: 'bg-cyan-500', icon: '🧊' },
  { id: 'abstract', label: 'Abstract', color: 'bg-pink-500', icon: '🎭' },
  { id: 'gaming', label: 'Gaming', color: 'bg-green-500', icon: '🎮' },
  { id: 'music', label: 'Music', color: 'bg-yellow-500', icon: '🎵' },
  { id: 'sbt', label: 'SBT', color: 'bg-orange-500', icon: '🏆' },
  { id: 'oats', label: 'OATS', color: 'bg-amber-500', icon: '🥇' }
];

interface LiveNFTMintingInterfaceProps {
  collectionAddress: string;
  collectionName: string;
}

export const LiveNFTMintingInterface = ({ collectionAddress, collectionName }: LiveNFTMintingInterfaceProps) => {
  const { toast } = useToast();
  const { address: walletAddress } = useWallet();
  const { 
    mintNFT,
    isUploading,
    isMintPending,
    isConfirming,
    isConfirmed,
    hash,
    error
  } = useRealNFTMinting();

  // Fetch real-time collection data from blockchain
  const {
    mintedCount,
    totalSupply,
    remaining,
    progress,
    formattedMintPrice,
    mintPrice,
    isMintingAvailable,
    mintEnabled,
    paused,
    isLoading: collectionDataLoading
  } = useCollectionData(collectionAddress);

  // Check mint limit for wallet
  const { data: mintLimitCheck, refetch: refetchMintLimit } = useCanWalletMint(
    collectionAddress, 
    walletAddress || '', 
    1
  );
  const incrementMintCount = useIncrementMintCount();

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    externalUrl: '',
    backgroundColor: '',
  });

  const [attributes, setAttributes] = useState<NFTAttribute[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  
  // Upload progress state
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStage, setUploadStage] = useState<'idle' | 'uploading' | 'minting' | 'complete'>('idle');

  const handleFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!IPFSService.validateFileType(file)) {
      toast({
        title: "Invalid file type",
        description: "Please select a valid image, video, audio, or PDF file.",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: `File size must be less than 5MB. Current size: ${IPFSService.formatFileSize(file.size)}`,
        variant: "destructive",
      });
      return;
    }

    setSelectedFile(file);
    
    // Create preview URL
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
  }, [toast]);

  const removeFile = useCallback(() => {
    setSelectedFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl('');
    }
  }, [previewUrl]);

  const addAttribute = () => {
    setAttributes([...attributes, { trait_type: '', value: '' }]);
  };

  const updateAttribute = (index: number, field: 'trait_type' | 'value', value: string) => {
    const updated = [...attributes];
    updated[index][field] = value;
    setAttributes(updated);
  };

  const removeAttribute = (index: number) => {
    setAttributes(attributes.filter((_, i) => i !== index));
  };

  const handleTagToggle = (tagId: string) => {
    setSelectedTags(prev => {
      if (prev.includes(tagId)) {
        return prev.filter(id => id !== tagId);
      } else if (prev.length < 3) {
        return [...prev, tagId];
      } else {
        return prev; // Don't add if already at max
      }
    });
  };

  const validateForm = (): boolean => {
    if (!formData.name.trim()) {
      toast({
        title: "Missing name",
        description: "Please enter a name for your NFT.",
        variant: "destructive",
      });
      return false;
    }

    if (!formData.description.trim()) {
      toast({
        title: "Missing description", 
        description: "Please enter a description for your NFT.",
        variant: "destructive",
      });
      return false;
    }

    if (!selectedFile) {
      toast({
        title: "Missing file",
        description: "Please select a file for your NFT.",
        variant: "destructive",
      });
      return false;
    }

    if (selectedTags.length < 1 || selectedTags.length > 3) {
      toast({
        title: "Invalid tags",
        description: "Please select 1-3 category tags for your NFT.",
        variant: "destructive",
      });
      return false;
    }

    return true;
  };

  const handleMint = async () => {
    if (!validateForm()) return;

    // Check mint limit before proceeding
    if (mintLimitCheck && !mintLimitCheck.can_mint) {
      toast({
        title: "Mint Limit Reached",
        description: `You have already minted ${mintLimitCheck.minted} NFT${mintLimitCheck.minted > 1 ? 's' : ''} from this collection (limit: ${mintLimitCheck.limit})`,
        variant: "destructive",
      });
      return;
    }

    try {
      setUploadStage('uploading');
      setUploadProgress(20);

      // Create metadata
      const metadata: NFTMetadata = {
        name: formData.name,
        description: formData.description,
        image: '', // Will be set after upload
        attributes: attributes.filter(attr => attr.trait_type && attr.value).map(attr => ({
          trait_type: attr.trait_type,
          value: attr.value
        })),
        ...(formData.externalUrl && { external_url: formData.externalUrl }),
        ...(formData.backgroundColor && { background_color: formData.backgroundColor.replace('#', '') }),
      };

      setUploadProgress(50);
      setUploadStage('minting');

      // Mint NFT using the real minting hook
      await mintNFT({
        contractAddress: collectionAddress,
        name: formData.name,
        description: formData.description,
        image: selectedFile!,
        attributes: attributes.filter(attr => attr.trait_type && attr.value),
        mintPrice: 0.01 // This will be determined by the contract
      });
      
      // Increment mint count in database after successful mint
      if (walletAddress) {
        await incrementMintCount.mutateAsync({
          collectionAddress,
          walletAddress,
          amount: 1,
        });
        // Refetch mint limit to update UI
        refetchMintLimit();
      }
      
      setUploadProgress(100);
      setUploadStage('complete');

    } catch (error: any) {
      console.error('Minting error:', error);
      setUploadStage('idle');
      setUploadProgress(0);
    }
  };

  const resetForm = () => {
    setFormData({ name: '', description: '', externalUrl: '', backgroundColor: '' });
    setAttributes([]);
    setSelectedTags([]);
    removeFile();
    setUploadStage('idle');
    setUploadProgress(0);
  };

  const isLoading = isUploading || isMintPending || isConfirming;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Collection Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="w-5 h-5" />
            Minting to: {collectionName}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Contract: <code className="text-xs">{collectionAddress}</code>
          </p>
          
          {collectionDataLoading ? (
            <div className="flex items-center gap-2 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading collection data...
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-muted/30 p-2 rounded">
                <div className="text-xs text-muted-foreground">Minted</div>
                <div className="text-lg font-semibold">{mintedCount} / {totalSupply}</div>
              </div>
              <div className="bg-muted/30 p-2 rounded">
                <div className="text-xs text-muted-foreground">Mint Price</div>
                <div className="text-lg font-semibold">{formattedMintPrice}G</div>
              </div>
              <div className="bg-muted/30 p-2 rounded">
                <div className="text-xs text-muted-foreground">Remaining</div>
                <div className="text-lg font-semibold">{remaining}</div>
              </div>
              <div className="bg-muted/30 p-2 rounded">
                <div className="text-xs text-muted-foreground">Status</div>
                <div className="text-sm font-semibold">
                  {paused ? (
                    <Badge variant="destructive">Paused</Badge>
                  ) : !mintEnabled ? (
                    <Badge variant="secondary">Disabled</Badge>
                  ) : (
                    <Badge variant="default">Active</Badge>
                  )}
                </div>
              </div>
            </div>
          )}
          
          {!isMintingAvailable && !collectionDataLoading && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {paused ? 'Minting is paused' : !mintEnabled ? 'Minting is disabled' : 'Collection is sold out'}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Upload Progress */}
      {uploadStage !== 'idle' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {uploadStage === 'complete' ? (
                <CheckCircle className="w-5 h-5 text-green-500" />
              ) : (
                <Loader2 className="w-5 h-5 animate-spin" />
              )}
              Minting Progress
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Progress value={uploadProgress} />
              <div className="text-sm text-muted-foreground">
                {uploadStage === 'uploading' && 'Uploading files to IPFS...'}
                {uploadStage === 'minting' && 'Minting NFT on blockchain...'}
                {uploadStage === 'complete' && 'NFT minted successfully!'}
              </div>
              
              {hash && (
                <div className="text-xs">
                  <strong>Transaction Hash:</strong> {hash}
                </div>
              )}
              
              {uploadStage === 'complete' && (
                <Button onClick={resetForm} className="w-full">
                  Mint Another NFT
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Minting Form */}
      {uploadStage === 'idle' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileImage className="w-5 h-5" />
              Create New NFT
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* File Upload */}
            <div className="space-y-4">
              <Label>Upload File (Max 5MB)</Label>
              {!selectedFile ? (
                <div className="border-2 border-dashed border-muted rounded-lg p-8">
                  <div className="text-center">
                    <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                    <div className="text-lg font-medium mb-2">Upload your NFT file</div>
                    <div className="text-sm text-muted-foreground mb-4">
                      Supported formats: JPG, PNG, GIF, WEBP, SVG, MP4, WEBM, MP3, WAV, PDF
                    </div>
                    <Input
                      type="file"
                      accept="image/*,video/*,audio/*,.pdf"
                      onChange={handleFileSelect}
                      className="max-w-xs"
                    />
                  </div>
                </div>
              ) : (
                <div className="border rounded-lg p-4">
                  <div className="flex items-start gap-4">
                    {selectedFile.type.startsWith('image/') ? (
                      <img
                        src={previewUrl}
                        alt="Preview"
                        className="w-24 h-24 object-cover rounded"
                      />
                    ) : (
                      <div className="w-24 h-24 bg-muted rounded flex items-center justify-center">
                        <FileImage className="w-8 h-8 text-muted-foreground" />
                      </div>
                    )}
                    <div className="flex-1">
                      <div className="font-medium">{selectedFile.name}</div>
                      <div className="text-sm text-muted-foreground">
                        {IPFSService.formatFileSize(selectedFile.size)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {selectedFile.type}
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={removeFile}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <Separator />

            {/* Basic Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter NFT name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="backgroundColor">Background Color</Label>
                <Input
                  id="backgroundColor"
                  type="color"
                  value={formData.backgroundColor}
                  onChange={(e) => setFormData({ ...formData, backgroundColor: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description *</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Describe your NFT"
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="externalUrl">External URL (Optional)</Label>
              <Input
                id="externalUrl"
                type="url"
                value={formData.externalUrl}
                onChange={(e) => setFormData({ ...formData, externalUrl: e.target.value })}
                placeholder="https://example.com"
              />
            </div>

            <Separator />

            {/* Attributes */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label>Attributes (Optional)</Label>
                <Button type="button" variant="outline" size="sm" onClick={addAttribute}>
                  Add Attribute
                </Button>
              </div>
              
              {attributes.map((attr, index) => (
                <div key={index} className="flex gap-2">
                  <Input
                    placeholder="Trait type (e.g., Color)"
                    value={attr.trait_type}
                    onChange={(e) => updateAttribute(index, 'trait_type', e.target.value)}
                  />
                  <Input
                    placeholder="Value (e.g., Blue)"
                    value={attr.value}
                    onChange={(e) => updateAttribute(index, 'value', e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => removeAttribute(index)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>

            <Separator />

            {/* Category Tags */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4" />
                  <Label>Category Tags *</Label>
                </div>
                <Badge variant={selectedTags.length >= 1 && selectedTags.length <= 3 ? "default" : "destructive"}>
                  {selectedTags.length}/3 selected
                </Badge>
              </div>
              
              <div className="text-sm text-muted-foreground mb-3">
                Select 1-3 categories that best describe your NFT
              </div>
              
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {NFT_CATEGORIES.map((category) => (
                  <div
                    key={category.id}
                    className={`relative cursor-pointer rounded-lg border-2 p-3 transition-all ${
                      selectedTags.includes(category.id)
                        ? 'border-primary bg-primary/10'
                        : 'border-muted hover:border-muted-foreground/20'
                    } ${selectedTags.length >= 3 && !selectedTags.includes(category.id) ? 'opacity-50 cursor-not-allowed' : ''}`}
                    onClick={() => handleTagToggle(category.id)}
                  >
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        checked={selectedTags.includes(category.id)}
                        disabled={selectedTags.length >= 3 && !selectedTags.includes(category.id)}
                        className="pointer-events-none"
                      />
                      <span className="text-lg">{category.icon}</span>
                      <span className="text-sm font-medium">{category.label}</span>
                    </div>
                  </div>
                ))}
              </div>
              
              {selectedTags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedTags.map((tagId) => {
                    const category = NFT_CATEGORIES.find(c => c.id === tagId);
                    return category ? (
                      <Badge key={tagId} variant="secondary" className="flex items-center gap-1">
                        <span>{category.icon}</span>
                        {category.label}
                      </Badge>
                    ) : null;
                  })}
                </div>
              )}
            </div>

            <Separator />

            {/* Mint Button */}
            <div className="space-y-4">
              <div className="bg-muted p-3 rounded-lg">
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Collection Mint Price</span>
                    <span className="font-medium">{formattedMintPrice}G</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Platform Fee</span>
                    <span className="font-medium">50G</span>
                  </div>
                  <div className="border-t pt-2">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-bold">Total Cost</span>
                      <span className="font-bold">{(parseFloat(formattedMintPrice) + 50).toFixed(2)}G</span>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground text-center">
                    Individual NFT creation with metadata storage
                  </p>
                </div>
              </div>

              {/* Mint Limit Status */}
              {mintLimitCheck && mintLimitCheck.limit > 0 && (
                <div className={`p-3 rounded-lg text-sm ${mintLimitCheck.can_mint ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                  <div className="flex justify-between items-center">
                    <span>Mint Limit</span>
                    <span className="font-medium">
                      {mintLimitCheck.minted} / {mintLimitCheck.limit} minted
                    </span>
                  </div>
                  {!mintLimitCheck.can_mint && (
                    <p className="text-xs mt-1">
                      You have reached the maximum mint limit for this collection.
                    </p>
                  )}
                </div>
              )}
              
              <Button
                onClick={handleMint}
                disabled={isLoading || !isMintingAvailable || collectionDataLoading || (mintLimitCheck && !mintLimitCheck.can_mint)}
                className="w-full"
                size="lg"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    {isUploading ? 'Uploading...' : isMintPending ? 'Minting...' : 'Confirming...'}
                  </>
              ) : !isMintingAvailable ? (
                'Minting Unavailable'
              ) : (mintLimitCheck && !mintLimitCheck.can_mint) ? (
                'Mint Limit Reached'
              ) : (
                `Create NFT (${(parseFloat(formattedMintPrice) + 50).toFixed(2)}G total)`
              )}
            </Button>
            
            <div className="text-xs text-muted-foreground text-center">
              Files uploaded to IPFS • Metadata stored on-chain • 50G platform fee applies
            </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Error Display */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {error.message || "Minting failed"}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
};