import { useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Upload, ExternalLink, FolderOpen, CheckCircle2 } from 'lucide-react';
import { useWallet } from '@/hooks/useWallet';
import { useWriteContract, useWaitForTransactionReceipt, useSwitchChain, useChainId } from 'wagmi';
import { NFT_COLLECTION_ABI } from '@/config/contracts';
import { supabase } from '@/integrations/supabase/client';
import { useCollectionChain } from '@/hooks/useCollectionChain';

interface CollectionMetadataUploadProps {
  contractAddress: string;
  contractName: string;
}

export function CollectionMetadataUpload({ contractAddress, contractName }: CollectionMetadataUploadProps) {
  const { toast } = useToast();
  const { address } = useWallet();
  const { getTxUrl, chainId: targetChainId, chainName } = useCollectionChain(contractAddress);
  const currentChainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const [files, setFiles] = useState<FileList | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [ipfsCID, setIpfsCID] = useState<string>('');
  const [txHash, setTxHash] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { writeContract, data: hash, isPending: isContractPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash,
  });

  const handleFolderSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (selectedFiles && selectedFiles.length > 0) {
      setFiles(selectedFiles);
      setUploadProgress(0);
      setIpfsCID('');
      setTxHash('');
    }
  };

  const handleUpload = async () => {
    if (!files || files.length === 0) {
      toast({
        title: "No files selected",
        description: "Please select a folder containing your NFT metadata",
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

    setUploading(true);
    setUploadProgress(10);

    try {
      // Create FormData with all files
      const formData = new FormData();
      
      // Add all files to FormData
      for (let i = 0; i < files.length; i++) {
        formData.append('files', files[i], files[i].webkitRelativePath || files[i].name);
      }

      // Add folder name for R2
      formData.append('folder', 'nft-metadata');

      // Add metadata (normalize contract address to lowercase)
      const pinataMetadata = JSON.stringify({
        name: `${contractName} Metadata Collection`,
        keyvalues: {
          uploadedAt: new Date().toISOString(),
          contractAddress: contractAddress.toLowerCase(),
          creatorWallet: address,
          fileCount: files.length.toString()
        }
      });
      formData.append('pinataMetadata', pinataMetadata);

      setUploadProgress(30);

      // Upload to R2 via edge function
      const { data, error } = await supabase.functions.invoke('upload-folder-to-r2', {
        body: formData,
      });

      if (error) {
        throw new Error(`Upload failed: ${error.message}`);
      }

      if (!data?.folderUrl) {
        throw new Error('No folder URL returned from upload');
      }

      const folderUrl = data.folderUrl;
      setIpfsCID(folderUrl);
      setUploadProgress(70);

      toast({
        title: "Upload successful",
        description: `Files uploaded to R2: ${folderUrl}`,
      });

      // Call setBaseURI on the contract FIRST (verify ownership)
      // IMPORTANT: Ensure baseURI ends with "/" for proper tokenURI resolution
      // The contract will append "tokenId.json" to this base URI
      // Example: https://r2url/folder/ + 0.json = https://r2url/folder/0.json
      const baseURI = folderUrl.endsWith('/') ? folderUrl : `${folderUrl}/`;
      
      console.log(`📝 Setting base URI on contract: ${baseURI} (chain ${targetChainId} ${chainName})`);

      // Auto-switch wallet to collection's native chain
      if (currentChainId !== targetChainId) {
        try {
          toast({ title: `Switching to ${chainName}`, description: `Collection lives on ${chainName} (chainId ${targetChainId}).` });
          await switchChainAsync({ chainId: targetChainId });
        } catch (e: any) {
          throw new Error(`Please switch your wallet to ${chainName} (chainId ${targetChainId}) and retry.`);
        }
      }

      writeContract({
        address: contractAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        functionName: 'setBaseURI',
        args: [baseURI],
        chainId: targetChainId,
      } as any);

      setUploadProgress(100);

    } catch (error: any) {
      console.error('Upload error:', error);
      toast({
        title: "Upload failed",
        description: error.message || "Failed to upload metadata to IPFS",
        variant: "destructive"
      });
      setUploadProgress(0);
    } finally {
      setUploading(false);
    }
  };

  // Update when transaction is confirmed - Update DB AFTER on-chain success
  if (isConfirmed && hash && !txHash && ipfsCID) {
    setTxHash(hash);
    
    // Update database AFTER blockchain confirmation
    // ipfsCID now contains the full R2 URL
    const updateDB = async () => {
      const baseUri = ipfsCID.endsWith('/') ? ipfsCID : `${ipfsCID}/`;
      const { error: dbError } = await supabase
        .from('user_contracts')
        .update({ base_uri: baseUri })
        .eq('contract_address', contractAddress.toLowerCase());

      if (dbError) {
        console.error('Failed to update base_uri:', dbError);
        toast({
          title: "Warning",
          description: "Blockchain updated but database sync failed",
          variant: "destructive"
        });
      } else {
        console.log('✅ Database synced with blockchain');
        
        // Auto-trigger metadata sync after successful upload
        toast({
          title: "Base URI set successfully",
          description: "Syncing NFT metadata from blockchain...",
        });

        try {
          const { error: syncError } = await supabase.functions.invoke('sync-nft-metadata', {
            body: { collectionAddress: contractAddress }
          });

          if (syncError) {
            console.error('Auto-sync failed:', syncError);
            toast({
              title: "Metadata uploaded",
              description: "Base URI set but auto-sync failed. Use 'Sync Metadata' button manually.",
              variant: "destructive"
            });
          } else {
            toast({
              title: "Complete!",
              description: "Metadata uploaded and synced successfully",
            });
          }
        } catch (syncErr) {
          console.error('Auto-sync error:', syncErr);
        }
      }
    };
    
    updateDB();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="w-5 h-5" />
          Upload Collection Metadata
        </CardTitle>
        <CardDescription>
          Upload your complete NFT metadata folder (images + JSON files) to IPFS and set as base URI
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Contract Info */}
        <div className="p-3 bg-muted rounded-lg space-y-1">
          <div className="text-sm font-medium">{contractName}</div>
          <div className="text-xs text-muted-foreground font-mono">{contractAddress}</div>
        </div>

        {/* Folder Selection */}
        <div className="space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            // @ts-ignore - webkitdirectory is not in TS types but works in browsers
            webkitdirectory=""
            directory=""
            multiple
            onChange={handleFolderSelect}
            className="hidden"
          />
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            className="w-full"
            disabled={uploading || isContractPending || isConfirming}
          >
            <FolderOpen className="w-4 h-4 mr-2" />
            {files ? `${files.length} files selected` : 'Select Metadata Folder'}
          </Button>
          {files && (
            <div className="text-sm text-muted-foreground">
              <div className="font-medium">Selected files:</div>
              <div className="max-h-32 overflow-y-auto space-y-1 mt-1">
                {Array.from(files).slice(0, 10).map((file, idx) => (
                  <div key={idx} className="text-xs truncate">
                    • {file.webkitRelativePath || file.name}
                  </div>
                ))}
                {files.length > 10 && (
                  <div className="text-xs">... and {files.length - 10} more files</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Upload Progress */}
        {uploadProgress > 0 && (
          <div className="space-y-2">
            <Progress value={uploadProgress} className="w-full" />
            <div className="text-sm text-muted-foreground text-center">
              {uploadProgress < 70 ? 'Uploading to IPFS...' : 
               uploadProgress < 100 ? 'Setting base URI...' : 
               'Complete!'}
            </div>
          </div>
        )}

        {/* Storage URL Display */}
        {ipfsCID && (
          <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-lg space-y-1">
            <div className="text-sm font-medium text-green-600 dark:text-green-400 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              Uploaded to Storage
            </div>
            <div className="text-xs font-mono break-all">{ipfsCID}</div>
            <a
              href={ipfsCID}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-primary hover:underline flex items-center gap-1"
            >
              View Files <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        {/* Transaction Status */}
        {(isContractPending || isConfirming || isConfirmed) && (
          <div className="p-3 bg-muted rounded-lg space-y-2">
            <div className="text-sm font-medium flex items-center gap-2">
              {isConfirmed ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                  Transaction Confirmed
                </>
              ) : (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isContractPending ? 'Awaiting wallet confirmation...' : 'Confirming transaction...'}
                </>
              )}
            </div>
            {hash && (
              <a
                href={getTxUrl(hash)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary hover:underline flex items-center gap-1"
              >
                View Transaction <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}

        {/* Upload Button */}
        <Button
          onClick={handleUpload}
          disabled={!files || uploading || isContractPending || isConfirming || isConfirmed}
          className="w-full"
        >
          {uploading || isContractPending || isConfirming ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {uploading ? 'Uploading...' : isContractPending ? 'Confirm in Wallet' : 'Confirming...'}
            </>
          ) : isConfirmed ? (
            <>
              <CheckCircle2 className="w-4 h-4 mr-2" />
              Upload Complete
            </>
          ) : (
            <>
              <Upload className="w-4 h-4 mr-2" />
              Upload & Set Base URI
            </>
          )}
        </Button>

        {/* Instructions */}
        <div className="text-xs text-muted-foreground space-y-1 pt-2 border-t">
          <div className="font-medium">Instructions:</div>
          <ol className="list-decimal list-inside space-y-1">
            <li>Prepare a folder with images (0.png, 1.png, etc.) and metadata files (0.json, 1.json, etc.)</li>
            <li>Click "Select Metadata Folder" and choose your folder</li>
            <li>Click "Upload & Set Base URI" to upload to IPFS and update your contract</li>
            <li>Confirm the transaction in your wallet</li>
          </ol>
        </div>
      </CardContent>
    </Card>
  );
}
