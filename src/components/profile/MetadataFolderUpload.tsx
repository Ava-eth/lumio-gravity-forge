import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Upload, ExternalLink, FileJson, Copy, CheckCircle2, FolderOpen } from 'lucide-react';
import { useWallet } from '@/hooks/useWallet';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface MetadataFolderUploadProps {
  contractAddress: string;
  contractName: string;
  onMetadataUploaded?: (cid: string) => void;
}

export function MetadataFolderUpload({ contractAddress, contractName, onMetadataUploaded }: MetadataFolderUploadProps) {
  const { toast } = useToast();
  const { address } = useWallet();
  const [imageFiles, setImageFiles] = useState<FileList | null>(null);
  const [metadataFiles, setMetadataFiles] = useState<FileList | null>(null);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadingMetadata, setUploadingMetadata] = useState(false);
  const [imagesIpfsCID, setImagesIpfsCID] = useState<string>('');
  const [metadataIpfsCID, setMetadataIpfsCID] = useState<string>('');

  const handleImageUpload = async () => {
    if (!imageFiles || imageFiles.length === 0) {
      toast({
        title: "No images selected",
        description: "Please select image files to upload",
        variant: "destructive"
      });
      return;
    }

    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to continue",
        variant: "destructive"
      });
      return;
    }

    setUploadingImages(true);

    try {
      const formData = new FormData();
      
      for (let i = 0; i < imageFiles.length; i++) {
        formData.append('files', imageFiles[i]);
      }

      const pinataMetadata = JSON.stringify({
        name: `${contractName} Images`,
        keyvalues: {
          uploadedAt: new Date().toISOString(),
          contractAddress: contractAddress.toLowerCase(),
          creatorWallet: address,
          fileCount: imageFiles.length.toString(),
          type: 'images'
        }
      });
      formData.append('pinataMetadata', pinataMetadata);

      const { data, error } = await supabase.functions.invoke('upload-folder-to-ipfs', {
        body: formData,
      });

      if (error) {
        throw new Error(`Upload failed: ${error.message}`);
      }

      if (!data?.IpfsHash) {
        throw new Error('No IPFS hash returned from upload');
      }

      const cid = data.IpfsHash;
      setImagesIpfsCID(cid);

      toast({
        title: "Images uploaded successfully",
        description: `IPFS CID: ${cid}`,
      });

    } catch (error: any) {
      console.error('Upload error:', error);
      toast({
        title: "Upload failed",
        description: error.message || "Failed to upload images to IPFS",
        variant: "destructive"
      });
    } finally {
      setUploadingImages(false);
    }
  };

  const handleMetadataUpload = async () => {
    if (!metadataFiles || metadataFiles.length === 0) {
      toast({
        title: "No metadata files selected",
        description: "Please select JSON metadata files to upload",
        variant: "destructive"
      });
      return;
    }

    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to continue",
        variant: "destructive"
      });
      return;
    }

    setUploadingMetadata(true);

    try {
      const formData = new FormData();
      
      for (let i = 0; i < metadataFiles.length; i++) {
        formData.append('files', metadataFiles[i]);
      }

      const pinataMetadata = JSON.stringify({
        name: `${contractName} Metadata`,
        keyvalues: {
          uploadedAt: new Date().toISOString(),
          contractAddress: contractAddress.toLowerCase(),
          creatorWallet: address,
          fileCount: metadataFiles.length.toString(),
          type: 'metadata'
        }
      });
      formData.append('pinataMetadata', pinataMetadata);

      const { data, error } = await supabase.functions.invoke('upload-folder-to-ipfs', {
        body: formData,
      });

      if (error) {
        throw new Error(`Upload failed: ${error.message}`);
      }

      if (!data?.IpfsHash) {
        throw new Error('No IPFS hash returned from upload');
      }

      const cid = data.IpfsHash;
      setMetadataIpfsCID(cid);

      // Notify parent component
      if (onMetadataUploaded) {
        onMetadataUploaded(cid);
      }

      toast({
        title: "Metadata uploaded successfully",
        description: `IPFS CID: ${cid}`,
      });

    } catch (error: any) {
      console.error('Upload error:', error);
      toast({
        title: "Upload failed",
        description: error.message || "Failed to upload metadata to IPFS",
        variant: "destructive"
      });
    } finally {
      setUploadingMetadata(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied to clipboard",
      description: "IPFS link copied successfully",
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FolderOpen className="w-5 h-5" />
          Upload Metadata to IPFS
        </CardTitle>
        <CardDescription>
          Upload both images and metadata JSON files to IPFS
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Contract Info */}
        <div className="p-3 bg-muted rounded-lg space-y-1">
          <div className="text-sm font-medium">{contractName}</div>
          <div className="text-xs text-muted-foreground font-mono">{contractAddress}</div>
        </div>

        {/* Instructions Alert */}
        <Alert>
          <FileJson className="h-4 w-4" />
          <AlertDescription className="text-xs">
            <strong>Important:</strong> Name your files sequentially (0.png, 1.png... and 0.json, 1.json...)
            <br />
            Each JSON file should reference the corresponding image using the IPFS URL from the image upload.
          </AlertDescription>
        </Alert>

        {/* Step 1: Upload Images */}
        <div className="space-y-3 p-4 border rounded-lg">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">
              1
            </div>
            <div>
              <h3 className="font-semibold flex items-center gap-2">
                <Upload className="w-4 h-4" />
                Upload Image Folder
              </h3>
              <p className="text-xs text-muted-foreground">Upload NFT images (0.png, 1.png, 2.png...)</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="image-files">Image Files</Label>
            <Input
              id="image-files"
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => setImageFiles(e.target.files)}
              disabled={uploadingImages}
            />
            {imageFiles && (
              <div className="text-sm text-muted-foreground">
                {imageFiles.length} file(s) selected
              </div>
            )}
          </div>

          <Button
            onClick={handleImageUpload}
            disabled={!imageFiles || uploadingImages}
            className="w-full"
          >
            {uploadingImages ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Uploading Images...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                Upload Image Folder
              </>
            )}
          </Button>

          {imagesIpfsCID && (
            <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-lg space-y-2">
              <div className="text-sm font-medium text-green-600 dark:text-green-400 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                Images Uploaded Successfully
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 text-xs font-mono break-all bg-background p-2 rounded">
                  ipfs://{imagesIpfsCID}/
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copyToClipboard(`ipfs://${imagesIpfsCID}/`)}
                >
                  <Copy className="w-3 h-3" />
                </Button>
              </div>
              <a
                href={`https://gateway.pinata.cloud/ipfs/${imagesIpfsCID}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary hover:underline flex items-center gap-1"
              >
                View on IPFS Gateway <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>

        {/* Step 2: Upload Metadata */}
        <div className="space-y-3 p-4 border rounded-lg">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">
              2
            </div>
            <div>
              <h3 className="font-semibold flex items-center gap-2">
                <FileJson className="w-4 h-4" />
                Upload Metadata Folder
              </h3>
              <p className="text-xs text-muted-foreground">Upload JSON metadata files (0.json, 1.json, 2.json...)</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="metadata-files">Metadata JSON Files</Label>
            <Input
              id="metadata-files"
              type="file"
              accept=".json"
              multiple
              onChange={(e) => setMetadataFiles(e.target.files)}
              disabled={uploadingMetadata || !imagesIpfsCID}
            />
            {metadataFiles && (
              <div className="text-sm text-muted-foreground">
                {metadataFiles.length} file(s) selected
              </div>
            )}
            {!imagesIpfsCID && (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                Upload images first to get the IPFS URL for your metadata files
              </p>
            )}
          </div>

          <Button
            onClick={handleMetadataUpload}
            disabled={!metadataFiles || uploadingMetadata || !imagesIpfsCID}
            className="w-full"
          >
            {uploadingMetadata ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Uploading Metadata...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                Upload Metadata Folder
              </>
            )}
          </Button>

          {metadataIpfsCID && (
            <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-lg space-y-2">
              <div className="text-sm font-medium text-green-600 dark:text-green-400 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                Metadata Uploaded Successfully
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 text-xs font-mono break-all bg-background p-2 rounded">
                  ipfs://{metadataIpfsCID}/
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copyToClipboard(`ipfs://${metadataIpfsCID}/`)}
                >
                  <Copy className="w-3 h-3" />
                </Button>
              </div>
              <a
                href={`https://gateway.pinata.cloud/ipfs/${metadataIpfsCID}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary hover:underline flex items-center gap-1"
              >
                View on IPFS Gateway <ExternalLink className="w-3 h-3" />
              </a>
              <div className="text-xs text-muted-foreground pt-2 border-t">
                <strong>Next step:</strong> Copy this metadata URI and set it as your collection's base URI using the contract manager.
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
