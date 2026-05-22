/**
 * AI Metadata Uploader - Complete workflow for uploading metadata to IPFS
 * Integrates with the AI agent for seamless collection setup
 */

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Upload, Check, AlertCircle, Loader2, Download, ExternalLink } from 'lucide-react';
import { uploadMetadataFolder, uploadCompleteCollection, downloadMetadataAsZip, type MetadataFile, type ImageFile } from '@/lib/ipfsUploader';
import { useWallet } from '@/hooks/useWallet';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface AIMetadataUploaderProps {
  metadata: Record<string, unknown>[];
  images?: { id: string; name: string; svg: string }[];
  collectionName?: string;
  onUploadComplete?: (cid: string, url: string) => void;
}

export function AIMetadataUploader({ 
  metadata, 
  images, 
  collectionName = 'My Collection',
  onUploadComplete 
}: AIMetadataUploaderProps) {
  const { user } = useWallet();
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadResult, setUploadResult] = useState<{ cid: string; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleUpload = async () => {
    if (!user?.wallet_address) {
      toast.error('Please connect your wallet first');
      return;
    }

    setUploading(true);
    setError(null);
    setProgress(0);

    try {
      // Prepare metadata files
      const metadataFiles: MetadataFile[] = metadata.map((meta, idx) => ({
        name: `${idx}.json`,
        content: meta,
      }));

      // Prepare image files if provided
      const imageFiles: ImageFile[] = images?.map((img, idx) => ({
        name: `${idx}.svg`,
        data: `data:image/svg+xml;base64,${btoa(img.svg)}`,
        type: 'image/svg+xml',
      })) || [];

      let result;

      if (imageFiles.length > 0) {
        // Upload both images and metadata
        result = await uploadCompleteCollection(
          metadataFiles,
          imageFiles,
          user.wallet_address,
          (current, total) => {
            setProgress((current / total) * 100);
          }
        );
      } else {
        // Upload metadata only
        result = await uploadMetadataFolder(metadataFiles, user.wallet_address);
        setProgress(100);
      }

      if (result.success && result.cid && result.url) {
        setUploadResult({ cid: result.cid, url: result.url });
        toast.success('Upload successful!', {
          description: `CID: ${result.cid.slice(0, 12)}...`,
        });
        onUploadComplete?.(result.cid, result.url);
      } else {
        throw new Error(result.error || 'Upload failed');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      setError(message);
      toast.error('Upload failed', { description: message });
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = () => {
    const metadataFiles: MetadataFile[] = metadata.map((meta, idx) => ({
      name: `${idx}.json`,
      content: meta,
    }));
    downloadMetadataAsZip(metadataFiles, collectionName);
    toast.success('Downloading metadata files...');
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard!');
  };

  return (
    <Card className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Upload to IPFS</h3>
          <p className="text-sm text-muted-foreground">
            {metadata.length} metadata files {images && images.length > 0 && `+ ${images.length} images`}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleDownload}
          disabled={uploading}
        >
          <Download className="w-4 h-4 mr-2" />
          Download
        </Button>
      </div>

      {!uploadResult && !error && (
        <div className="space-y-4">
          {uploading && (
            <div className="space-y-2">
              <Progress value={progress} className="h-2" />
              <p className="text-xs text-center text-muted-foreground">
                Uploading... {Math.round(progress)}%
              </p>
            </div>
          )}

          <Button
            onClick={handleUpload}
            disabled={uploading || !user?.wallet_address}
            className="w-full"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Uploading to IPFS...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                Upload to IPFS
              </>
            )}
          </Button>

          {!user?.wallet_address && (
            <p className="text-xs text-center text-muted-foreground">
              Connect your wallet to upload
            </p>
          )}
        </div>
      )}

      {uploadResult && (
        <div className="space-y-3 p-4 bg-green-50 dark:bg-green-950/20 rounded-lg border border-green-200 dark:border-green-800">
          <div className="flex items-center gap-2 text-green-700 dark:text-green-400">
            <Check className="w-5 h-5" />
            <span className="font-semibold">Upload Successful!</span>
          </div>

          <div className="space-y-2">
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">IPFS CID:</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-xs bg-background px-2 py-1 rounded border">
                  {uploadResult.cid}
                </code>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyToClipboard(uploadResult.cid)}
                >
                  Copy
                </Button>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Base URI:</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-xs bg-background px-2 py-1 rounded border">
                  {uploadResult.url}
                </code>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyToClipboard(uploadResult.url)}
                >
                  Copy
                </Button>
              </div>
            </div>
          </div>

          <div className="pt-2 space-y-2">
            <p className="text-xs text-muted-foreground">
              ✅ Metadata uploaded successfully
              <br />
              📝 Copy the Base URI above
              <br />
              🔗 Set it on your collection contract
            </p>

            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => window.open(`https://gateway.pinata.cloud/ipfs/${uploadResult.cid}`, '_blank')}
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              View on IPFS Gateway
            </Button>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/20 rounded-lg border border-red-200 dark:border-red-800">
          <div className="flex items-center gap-2 text-red-700 dark:text-red-400 mb-2">
            <AlertCircle className="w-5 h-5" />
            <span className="font-semibold">Upload Failed</span>
          </div>
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => {
              setError(null);
              setUploadResult(null);
            }}
          >
            Try Again
          </Button>
        </div>
      )}

      <div className="pt-4 border-t space-y-2">
        <h4 className="text-sm font-medium">What happens next?</h4>
        <ol className="text-xs text-muted-foreground space-y-1 list-decimal list-inside">
          <li>Your files are uploaded to IPFS (decentralized storage)</li>
          <li>You receive a unique CID (Content Identifier)</li>
          <li>Copy the Base URI and set it on your NFT contract</li>
          <li>Your NFTs will automatically load metadata from IPFS</li>
        </ol>
      </div>
    </Card>
  );
}
