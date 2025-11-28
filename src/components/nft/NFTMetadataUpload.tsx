import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import IPFSService from '@/services/ipfs';
import { supabase } from '@/integrations/supabase/client';
import { Upload, FileImage, CheckCircle, Loader2, Image as ImageIcon } from 'lucide-react';
import { useWallet } from '@/hooks/useWallet';

interface NFTMetadataUploadProps {
  nftId: string;
  currentImageUrl?: string;
  currentName?: string;
  currentDescription?: string;
  onUpdate?: () => void;
}

export function NFTMetadataUpload({ 
  nftId, 
  currentImageUrl, 
  currentName, 
  currentDescription,
  onUpdate 
}: NFTMetadataUploadProps) {
  const { toast } = useToast();
  const { address } = useWallet();
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(currentImageUrl || '');
  const [name, setName] = useState(currentName || '');
  const [description, setDescription] = useState(currentDescription || '');

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!IPFSService.validateFileType(file)) {
      toast({
        title: "Invalid file type",
        description: "Please select a valid image file",
        variant: "destructive"
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: `File must be less than 5MB. Current: ${IPFSService.formatFileSize(file.size)}`,
        variant: "destructive"
      });
      return;
    }

    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
  };

  const handleUpdate = async () => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet",
        variant: "destructive"
      });
      return;
    }

    try {
      setIsUploading(true);

      let newImageUrl = currentImageUrl;
      let newMetadataUri = '';

      // Upload new image if selected
      if (selectedFile) {
        toast({
          title: "Uploading to IPFS",
          description: "Uploading your image to Pinata..."
        });

        const imageResult = await IPFSService.uploadFile(selectedFile);
        newImageUrl = imageResult.url;
      }

      // Create updated metadata
      const metadata = {
        name: name || currentName || '',
        description: description || currentDescription || '',
        image: newImageUrl || '',
        attributes: [],
        external_url: '',
        background_color: ''
      };

      // Upload metadata to IPFS
      const metadataResult = await IPFSService.uploadJSON(metadata);
      newMetadataUri = metadataResult.url;

      // Update nft_metadata table (primary blockchain-synced table)
      // Note: nftId here is actually the UUID from the old nfts table
      // We need collection_address + token_id instead
      // For now, this code path may not be used for blockchain NFTs
      const { error: updateError } = await supabase
        .from('nft_metadata')
        .update({
          name: name || currentName,
          description: description || currentDescription,
          image_url: newImageUrl,
          metadata_uri: newMetadataUri,
          last_synced_at: new Date().toISOString()
        })
        .eq('id', nftId);

      if (updateError) throw updateError;

      toast({
        title: "Metadata updated",
        description: "NFT metadata has been updated successfully"
      });

      if (onUpdate) onUpdate();
    } catch (error: any) {
      console.error('Update error:', error);
      toast({
        title: "Update failed",
        description: error.message || "Failed to update NFT metadata",
        variant: "destructive"
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ImageIcon className="w-5 h-5" />
          Update NFT Metadata
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Image Upload */}
        <div className="space-y-2">
          <Label>NFT Image</Label>
          {previewUrl ? (
            <div className="relative">
              <img
                src={previewUrl}
                alt="NFT Preview"
                className="w-full h-48 object-cover rounded-lg"
              />
              <Button
                variant="secondary"
                size="sm"
                className="absolute bottom-2 right-2"
                onClick={() => document.getElementById('nft-image-upload')?.click()}
              >
                <Upload className="w-4 h-4 mr-2" />
                Change Image
              </Button>
            </div>
          ) : (
            <div className="border-2 border-dashed rounded-lg p-8 text-center">
              <FileImage className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <Button
                variant="outline"
                onClick={() => document.getElementById('nft-image-upload')?.click()}
              >
                <Upload className="w-4 h-4 mr-2" />
                Upload Image
              </Button>
            </div>
          )}
          <Input
            id="nft-image-upload"
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileSelect}
          />
          <p className="text-xs text-muted-foreground">
            Supported formats: JPG, PNG, GIF, WEBP, SVG (Max 5MB)
          </p>
        </div>

        {/* Name */}
        <div className="space-y-2">
          <Label htmlFor="nft-name">Name</Label>
          <Input
            id="nft-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter NFT name"
          />
        </div>

        {/* Description */}
        <div className="space-y-2">
          <Label htmlFor="nft-description">Description</Label>
          <Textarea
            id="nft-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Enter NFT description"
            rows={3}
          />
        </div>

        {/* Update Button */}
        <Button
          onClick={handleUpdate}
          disabled={isUploading}
          className="w-full"
        >
          {isUploading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Updating Metadata...
            </>
          ) : (
            <>
              <CheckCircle className="w-4 h-4 mr-2" />
              Update NFT Metadata
            </>
          )}
        </Button>

        <p className="text-xs text-muted-foreground">
          Updates will be saved to IPFS via Pinata and the database
        </p>
      </CardContent>
    </Card>
  );
}
