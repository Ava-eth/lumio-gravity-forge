import { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Upload, ExternalLink, Image, FileJson, Copy, CheckCircle2 } from 'lucide-react';
import { useWallet } from '@/hooks/useWallet';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { NFT_COLLECTION_ABI } from '@/config/contracts';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface ContractMetadataManagerProps {
  contractAddress: string;
  contractName: string;
}

export function ContractMetadataManager({ contractAddress, contractName }: ContractMetadataManagerProps) {
  const { toast } = useToast();
  const { address } = useWallet();
  const queryClient = useQueryClient();
  const [imageFiles, setImageFiles] = useState<FileList | null>(null);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [imagesIpfsCID, setImagesIpfsCID] = useState<string>('');
  const [metadataURI, setMetadataURI] = useState<string>('');
  const [settingBaseURI, setSettingBaseURI] = useState(false);

  const { writeContract, data: hash, isPending: isContractPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash,
  });

  const handleImageUpload = async () => {
    if (!imageFiles || imageFiles.length === 0) {
      toast({
        title: "No images selected",
        description: "Please select images to upload",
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

      // Normalize contract address to lowercase
      const pinataMetadata = JSON.stringify({
        name: `${contractName} Images`,
        keyvalues: {
          uploadedAt: new Date().toISOString(),
          contractAddress: contractAddress.toLowerCase(),
          creatorWallet: address,
          fileCount: imageFiles.length.toString()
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

  const handleSetBaseURI = async () => {
    if (!metadataURI || metadataURI.trim() === '') {
      toast({
        title: "No metadata URI provided",
        description: "Please enter a metadata URI",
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

    setSettingBaseURI(true);

    try {
      // Normalize URI: ensure it ends with "/" for folder-based metadata
      let normalizedURI = metadataURI.trim();
      if (!normalizedURI.endsWith('/')) {
        normalizedURI = `${normalizedURI}/`;
        console.log(`✅ Normalized URI: ${normalizedURI}`);
      }
      
      console.log('Setting base URI:', normalizedURI);
      
      // Call setBaseURI on the contract FIRST (verify ownership on-chain)
      writeContract({
        address: contractAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        functionName: 'setBaseURI',
        args: [normalizedURI],
      } as any);

    } catch (error: any) {
      console.error('Set base URI error:', error);
      toast({
        title: "Failed to set base URI",
        description: error.message || "Failed to set base URI on contract",
        variant: "destructive"
      });
      setSettingBaseURI(false);
    }
  };

  // Update when transaction is confirmed - Update DB AFTER on-chain success
  useEffect(() => {
    const updateDatabase = async () => {
      if (isConfirmed && hash && metadataURI && settingBaseURI) {
        setSettingBaseURI(false);
        
        try {
          // Normalize URI before storing in DB
          let normalizedURI = metadataURI.trim();
          if (!normalizedURI.endsWith('/')) {
            normalizedURI = `${normalizedURI}/`;
          }
          
          // Now update Supabase AFTER blockchain confirmation (normalize address)
          const { error: dbError } = await supabase
            .from('user_contracts')
            .update({ base_uri: normalizedURI })
            .eq('contract_address', contractAddress.toLowerCase());

          if (dbError) {
            console.error('Database update error:', dbError);
            toast({
              title: "Warning",
              description: "Blockchain updated but database sync failed. Please refresh.",
              variant: "destructive"
            });
            return;
          }

          console.log('✅ Database synced with blockchain');
          
          // Invalidate queries to refresh UI
          queryClient.invalidateQueries({ queryKey: ['user-contracts'] });
          queryClient.invalidateQueries({ queryKey: ['wallet-nfts'] });
          
          toast({
            title: "Base URI updated",
            description: `Metadata URI set to: ${normalizedURI}`,
          });
        } catch (error) {
          console.error('Error updating database:', error);
        }
      }
    };
    
    updateDatabase();
  }, [isConfirmed, hash, metadataURI, contractAddress, settingBaseURI, toast, queryClient]);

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
          <Upload className="w-5 h-5" />
          Manage Collection Metadata
        </CardTitle>
        <CardDescription>
          Upload images to IPFS and set metadata URI for your NFT collection
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Contract Info */}
        <div className="p-3 bg-muted rounded-lg space-y-1">
          <div className="text-sm font-medium">{contractName}</div>
          <div className="text-xs text-muted-foreground font-mono">{contractAddress}</div>
        </div>

        {/* Step 1: Upload Images */}
        <div className="space-y-3 p-4 border rounded-lg">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">
              1
            </div>
            <div>
              <h3 className="font-semibold flex items-center gap-2">
                <Image className="w-4 h-4" />
                Upload Images to IPFS
              </h3>
              <p className="text-xs text-muted-foreground">Upload your NFT images and get the IPFS link</p>
            </div>
          </div>

          <div className="space-y-2">
            <Input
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
                Uploading...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                Upload Images to IPFS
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
                  https://gateway.pinata.cloud/ipfs/{imagesIpfsCID}/
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copyToClipboard(`https://gateway.pinata.cloud/ipfs/${imagesIpfsCID}/`)}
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

        {/* Step 2: Set Metadata URI */}
        <div className="space-y-3 p-4 border rounded-lg">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">
              2
            </div>
            <div>
              <h3 className="font-semibold flex items-center gap-2">
                <FileJson className="w-4 h-4" />
                Set Metadata Base URI
              </h3>
              <p className="text-xs text-muted-foreground">Enter your metadata URI and set it on the contract</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="metadata-uri">Metadata Base URI</Label>
            <Input
              id="metadata-uri"
              type="text"
              placeholder="ipfs://QmXXX.../ or https://gateway.pinata.cloud/ipfs/QmXXX.../"
              value={metadataURI}
              onChange={(e) => setMetadataURI(e.target.value)}
              disabled={settingBaseURI || isContractPending || isConfirming}
            />
            <p className="text-xs text-muted-foreground">
              Make sure your metadata URI ends with a "/" (e.g., ipfs://QmXXX.../)
            </p>
          </div>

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
                  href={`https://explorer.gravity.xyz/tx/${hash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-primary hover:underline flex items-center gap-1"
                >
                  View Transaction <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}

          <Button
            onClick={handleSetBaseURI}
            disabled={!metadataURI || settingBaseURI || isContractPending || isConfirming || isConfirmed}
            className="w-full"
          >
            {isContractPending || isConfirming ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {isContractPending ? 'Confirm in Wallet' : 'Confirming...'}
              </>
            ) : isConfirmed ? (
              <>
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Base URI Set
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                Set Base URI on Contract
              </>
            )}
          </Button>
        </div>

        {/* Instructions */}
        <div className="text-xs text-muted-foreground space-y-2 pt-2 border-t">
          <div className="font-medium">How to use:</div>
          <ol className="list-decimal list-inside space-y-1">
            <li>Upload your NFT images (0.png, 1.png, 2.png, etc.) and copy the IPFS link</li>
            <li>Create metadata JSON files (0.json, 1.json, 2.json, etc.) referencing the image URLs</li>
            <li>Upload metadata folder to IPFS (using Pinata or IPFS directly)</li>
            <li>Paste the metadata base URI above and click "Set Base URI on Contract"</li>
            <li>Your NFTs will now display metadata when viewed in wallets and marketplaces</li>
          </ol>
        </div>
      </CardContent>
    </Card>
  );
}
