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
import { useToast } from '@/hooks/use-toast';
import { useNFTContract } from '@/hooks/useNFTContract';
import IPFSService, { type NFTMetadata } from '@/services/ipfs';
import { Upload, FileImage, Trash2, Eye, Loader2, CheckCircle, AlertCircle, Coins, Users } from 'lucide-react';

interface NFTAttribute {
  trait_type: string;
  value: string;
}

export const NFTMintingInterface = () => {
  const { toast } = useToast();
  const { 
    mintNFT, 
    mintPrice, 
    maxSupply, 
    totalSupply, 
    isMintEnabled,
    contractConfigured,
    isLoading: contractLoading,
    isSuccess,
    hash
  } = useNFTContract();

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    externalUrl: '',
    backgroundColor: '',
  });

  const [attributes, setAttributes] = useState<NFTAttribute[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  
  // Upload progress state
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStage, setUploadStage] = useState<'idle' | 'uploading-file' | 'creating-metadata' | 'minting' | 'complete'>('idle');
  const [imageHash, setImageHash] = useState<string>('');
  const [metadataHash, setMetadataHash] = useState<string>('');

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

    if (!isMintEnabled) {
      toast({
        title: "Minting disabled",
        description: "NFT minting is currently disabled.",
        variant: "destructive",
      });
      return false;
    }

    return true;
  };

  const handleMint = async () => {
    if (!validateForm()) return;

    try {
      setUploadStage('uploading-file');
      setUploadProgress(10);

      // Upload file to IPFS
      const fileResult = await IPFSService.uploadFile(selectedFile!);
      setImageHash(fileResult.hash);
      setUploadProgress(40);

      setUploadStage('creating-metadata');
      
      // Create metadata
      const metadata: NFTMetadata = {
        name: formData.name,
        description: formData.description,
        image: fileResult.url,
        attributes: attributes.filter(attr => attr.trait_type && attr.value),
        ...(formData.externalUrl && { external_url: formData.externalUrl }),
        ...(formData.backgroundColor && { background_color: formData.backgroundColor.replace('#', '') }),
      };

      // Upload metadata to IPFS
      const metadataResult = await IPFSService.uploadJSON(metadata);
      setMetadataHash(metadataResult.hash);
      setUploadProgress(70);

      setUploadStage('minting');
      
      // Mint NFT
      await mintNFT({
        tokenURI: metadataResult.url,
        price: mintPrice,
      });
      
      setUploadProgress(100);
      setUploadStage('complete');

    } catch (error: any) {
      console.error('Minting error:', error);
      toast({
        title: "Minting failed",
        description: error.message || "Failed to mint NFT",
        variant: "destructive",
      });
      setUploadStage('idle');
      setUploadProgress(0);
    }
  };

  const resetForm = () => {
    setFormData({ name: '', description: '', externalUrl: '', backgroundColor: '' });
    setAttributes([]);
    removeFile();
    setUploadStage('idle');
    setUploadProgress(0);
    setImageHash('');
    setMetadataHash('');
  };

  const getSupplyInfo = () => {
    const remaining = maxSupply - totalSupply;
    const percentage = totalSupply > 0 ? (totalSupply / maxSupply) * 100 : 0;
    return { remaining, percentage };
  };

  const { remaining, percentage } = getSupplyInfo();

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Contract Status */}
      {!contractConfigured && (
        <Card className="border-yellow-200 bg-yellow-50 dark:bg-yellow-950 dark:border-yellow-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-yellow-800 dark:text-yellow-200">
              <AlertCircle className="w-4 h-4" />
              <div className="text-sm">
                <strong>Demo Mode:</strong> Contract not configured. Please deploy the TestNFT contract and update the address in <code>src/config/contracts.ts</code>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Coins className="w-5 h-5" />
            Contract Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-lumio-primary">{mintPrice} ETH</div>
              <div className="text-sm text-muted-foreground">Mint Price</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">{totalSupply} / {maxSupply}</div>
              <div className="text-sm text-muted-foreground">Minted</div>
              <Progress value={percentage} className="mt-2" />
            </div>
            <div className="text-center">
              <Badge variant={isMintEnabled ? "default" : "destructive"}>
                {isMintEnabled ? "Minting Enabled" : "Minting Disabled"}
              </Badge>
              <div className="text-sm text-muted-foreground mt-1">Status</div>
            </div>
          </div>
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
                {uploadStage === 'uploading-file' && 'Uploading file to IPFS...'}
                {uploadStage === 'creating-metadata' && 'Creating metadata...'}
                {uploadStage === 'minting' && 'Minting NFT on blockchain...'}
                {uploadStage === 'complete' && 'NFT minted successfully!'}
              </div>
              
              {imageHash && (
                <div className="text-xs">
                  <strong>Image IPFS Hash:</strong> {imageHash}
                </div>
              )}
              
              {metadataHash && (
                <div className="text-xs">
                  <strong>Metadata IPFS Hash:</strong> {metadataHash}
                </div>
              )}
              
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

            {/* Mint Button */}
            <div className="space-y-4">
              {remaining <= 0 && (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Maximum supply reached. No more NFTs can be minted.
                  </AlertDescription>
                </Alert>
              )}
              
              <Button
                onClick={handleMint}
                disabled={contractLoading || !isMintEnabled || remaining <= 0}
                className="w-full"
                size="lg"
              >
                {contractLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Minting...
                  </>
                ) : (
                  <>
                    Mint NFT for {mintPrice} ETH
                  </>
                )}
              </Button>
              
              <div className="text-xs text-muted-foreground text-center">
                Gas fees are additional and paid separately
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};