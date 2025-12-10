import React, { ChangeEvent, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  Upload, 
  FileJson, 
  ExternalLink, 
  CheckCircle2, 
  Image as ImageIcon,
  Info,
  Loader2,
  Rocket,
  FileImage
} from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { useWriteContract, usePublicClient } from "wagmi";
import { NFT_COLLECTION_ABI } from "@/config/contracts";
import { Badge } from "@/components/ui/badge";

/**
 * MetadataFolderUpload - Simplified & Streamlined UI
 * 
 * A clean, modern interface for uploading NFT assets and metadata to IPFS.
 * Features a step-by-step workflow with clear visual feedback.
 */

interface Props {
  contractAddress: string;
  contractName?: string;
}

const ipfsGateways = [
  (cid: string, path: string) => `https://dweb.link/ipfs/${cid}/${path}`,
  (cid: string, path: string) => `https://cloudflare-ipfs.com/ipfs/${cid}/${path}`,
  (cid: string, path: string) => `https://ipfs.io/ipfs/${cid}/${path}`,
];

export function MetadataFolderUpload({ contractAddress, contractName }: Props) {
  const { toast } = useToast();
  const { address } = useWallet();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();

  const [imageFiles, setImageFiles] = useState<FileList | null>(null);
  const [metadataFiles, setMetadataFiles] = useState<FileList | null>(null);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadingMetadata, setUploadingMetadata] = useState(false);
  const [imagesIpfsCID, setImagesIpfsCID] = useState<string | null>(null);
  const [metadataIpfsCID, setMetadataIpfsCID] = useState<string | null>(null);
  const [isSettingBaseURI, setIsSettingBaseURI] = useState(false);
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);

  // Helper to build FormData and invoke supabase function upload-folder-to-r2
  const uploadFilesToR2 = async (files: FileList | null, type: "images" | "metadata") => {
    if (!files || files.length === 0) throw new Error("No files selected");

    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      // Preserve relative path if available (webkitRelativePath) so folder structure remains.
      formData.append("files", files[i], (files[i] as any).webkitRelativePath || files[i].name);
    }

    // Use appropriate folder name based on type
    formData.append("folder", type === "images" ? "nft-images" : "nft-metadata");

    const pinataMetadata = JSON.stringify({
      name: `${contractName || "Collection"} ${type} upload`,
      keyvalues: {
        uploadedAt: new Date().toISOString(),
        contractAddress: contractAddress.toLowerCase(),
        creatorWallet: address,
        fileCount: files.length.toString(),
        type,
      },
    });
    formData.append("pinataMetadata", pinataMetadata);

    const { data, error } = await supabase.functions.invoke("upload-folder-to-r2", {
      body: formData as any,
    } as any);

    if (error) throw new Error(error.message || "R2 upload error");
    if (!data?.folderUrl) throw new Error("No folder URL returned from upload");
    // Return the folder URL (HTTPS) instead of IPFS CID
    return { folderUrl: data.folderUrl as string, folderId: data.IpfsHash as string };
  };

  // Upload images (Step 1)
  const handleImagesUpload = async () => {
    if (!imageFiles || imageFiles.length === 0) {
      toast({ title: "No images selected", description: "Please select images to upload", variant: "destructive" });
      return;
    }
    if (!address) {
      toast({ title: "Wallet not connected", description: "Please connect your wallet to continue", variant: "destructive" });
      return;
    }

    setUploadingImages(true);
    try {
      const { folderUrl, folderId } = await uploadFilesToR2(imageFiles, "images");
      setImagesIpfsCID(folderUrl); // Store the full URL instead of just CID
      setCurrentStep(2);
      toast({ 
        title: "✓ Images uploaded successfully!", 
        description: `Your images are now on R2 storage. Ready for step 2.` 
      });
    } catch (err: any) {
      console.error("Images upload failed:", err);
      toast({ 
        title: "Upload failed", 
        description: err?.message || "Failed to upload images to R2", 
        variant: "destructive" 
      });
    } finally {
      setUploadingImages(false);
    }
  };

  // Try fetching ipfs://cid/<filename> using gateways, returns true if any gateway responds 200 and JSON parses
  const testIpfsFile = async (cid: string, filename: string) => {
    let lastErr: any = null;
    for (const g of ipfsGateways) {
      const url = g(cid, filename);
      try {
        const res = await fetch(url, { headers: { Accept: "application/json" } });
        if (!res.ok) {
          lastErr = new Error(`HTTP ${res.status} from ${url}`);
          continue;
        }
        // Try parse to ensure valid JSON
        await res.json();
        return { ok: true, url };
      } catch (err) {
        lastErr = err;
      }
    }
    return { ok: false, error: lastErr };
  };

  // Read tokenURI via contract for given tokenId
  const readTokenURI = async (tokenId: number) => {
    try {
      const tokenURI = await publicClient.readContract({
        address: contractAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        functionName: "tokenURI",
        args: [BigInt(tokenId)],
      } as any);
      return String(tokenURI || "");
    } catch (err) {
      return null;
    }
  };

  // Read tokenCounter (number minted so far)
  const readTokenCounter = async () => {
    try {
      // tokenCounter is public in contract, so it should exist in ABI
      const tc = await publicClient.readContract({
        address: contractAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        functionName: "tokenCounter",
      } as any);
      return Number(tc);
    } catch (err) {
      return null;
    }
  };

  // Upload metadata folder (Step 2) and attempt to set baseURI on-chain; then validate
  const handleMetadataUploadAndSetBaseURI = async () => {
    if (!metadataFiles || metadataFiles.length === 0) {
      toast({ title: "No metadata files selected", description: "Please select JSON metadata files to upload", variant: "destructive" });
      return;
    }
    if (!address) {
      toast({ title: "Wallet not connected", description: "Please connect your wallet to continue", variant: "destructive" });
      return;
    }

    setUploadingMetadata(true);
    try {
      // Upload metadata folder to R2 via edge function
      const { folderUrl, folderId } = await uploadFilesToR2(metadataFiles, "metadata");
      setMetadataIpfsCID(folderUrl);

      // R2 returns HTTPS URL, ensure it ends with /
      const baseUri = folderUrl.endsWith("/") ? folderUrl : `${folderUrl}/`;
      toast({ title: "Metadata uploaded", description: `Folder URL: ${folderUrl}. Attempting to set base URI on-chain...` });

      // Try to call setBaseURI on-chain using connected wallet (owner-only)
      setIsSettingBaseURI(true);
      let txHash: string | null = null;
      try {
        // Normalize contract address to 0x-prefixed form to satisfy template literal typing
        const normalizedAddress = (contractAddress.startsWith("0x") ? contractAddress : `0x${contractAddress}`) as `0x${string}`;

        const tx = await writeContractAsync({
          address: normalizedAddress,
          abi: NFT_COLLECTION_ABI,
          functionName: "setBaseURI",
          args: [baseUri],
        } as any);
        // writeContractAsync typically returns a transaction hash or object depending on wagmi version
        txHash = typeof tx === "string" ? tx : String((tx as any).hash || tx);
        toast({ title: "setBaseURI tx submitted", description: `Tx: ${txHash}` });
        // Wait for confirmation (publicClient.waitForTransactionReceipt expects a hash)
        if (txHash && typeof publicClient.waitForTransactionReceipt === "function") {
          await publicClient.waitForTransactionReceipt({ hash: txHash as `0x${string}` } as any);
        }
        toast({ title: "Base URI set on-chain", description: `Contract base URI set to ${baseUri}` });
      } catch (err: any) {
        console.warn("setBaseURI on-chain failed:", err?.message || err);
        toast({
          title: "setBaseURI failed",
          description:
            err?.message ||
            "Failed to set base URI on-chain (you may not be the contract owner). You can set it from the collection owner account via Manage Collection → Metadata.",
          variant: "destructive",
        });
      } finally {
        setIsSettingBaseURI(false);
      }

      // Validate on-chain resolution:
      //  - read tokenCounter and probe candidate token ids: 0, 1, tokenCounter-1 (if positive)
      //  - read tokenURI and try fetching via gateways

      const tc = await readTokenCounter();
      const candidates = new Set<number>([0, 1]);
      if (tc !== null) {
        if (tc > 0) candidates.add(tc - 1);
      }
      const candidateIds = Array.from(candidates).sort((a, b) => a - b);

      let success = false;
      let successInfo: { tokenId: number; tokenURI: string; gatewayUrl: string } | null = null;
      const failures: Array<{ tokenId: number; reason: string }> = [];

      for (const tokenId of candidateIds) {
        // read on-chain tokenURI
        const tokenURI = await readTokenURI(tokenId);
        if (!tokenURI) {
          failures.push({ tokenId, reason: "tokenURI() call returned empty or failed" });
          continue;
        }
        // tokenURI may be ipfs://CID/1.json or an http URL — normalize if ipfs://
        if (tokenURI.startsWith("ipfs://")) {
          // extract cid and path
          // tokenURI might be "ipfs://CID/1.json" or "ipfs://CID"
          const match = tokenURI.replace(/^ipfs:\/\//, "");
          // If tokenURI is just base (ends with /) then append tokenId.json
          let cidPart = match;
          let path = `${tokenId}.json`;
          if (match.endsWith("/")) {
            cidPart = match.slice(0, -1);
            // path is tokenId.json
          } else if (match.includes("/")) {
            // possible full path provided, e.g., CID/1.json
            const idx = match.indexOf("/");
            cidPart = match.slice(0, idx);
            path = match.slice(idx + 1);
          } else {
            // just CID, so path is tokenId.json
          }
          // Try gateways
          const test = await testIpfsFile(cidPart, path);
          if (test.ok) {
            success = true;
            successInfo = { tokenId, tokenURI, gatewayUrl: test.url };
            break;
          } else {
            failures.push({ tokenId, reason: `IPFS fetch failed: ${String(test.error)}` });
            continue;
          }
        } else if (tokenURI.startsWith("http://") || tokenURI.startsWith("https://")) {
          // Try direct fetch
          try {
            const res = await fetch(tokenURI, { headers: { Accept: "application/json" } });
            if (res.ok) {
              await res.json(); // ensure parseable
              success = true;
              successInfo = { tokenId, tokenURI, gatewayUrl: tokenURI };
              break;
            } else {
              failures.push({ tokenId, reason: `HTTP ${res.status} fetching ${tokenURI}` });
              continue;
            }
          } catch (err) {
            failures.push({ tokenId, reason: `Fetch failed: ${String(err)}` });
            continue;
          }
        } else {
          failures.push({ tokenId, reason: `Unsupported tokenURI format: ${tokenURI}` });
          continue;
        }
      }

      if (success && successInfo) {
        toast({
          title: "Metadata verified",
          description: `Token ${successInfo.tokenId} resolves: ${successInfo.gatewayUrl}`,
        });
      } else {
        // Show detailed failure message
        const lines = failures.map((f) => `token ${f.tokenId}: ${f.reason}`).join("\n");
        toast({
          title: "Metadata verification failed",
          description: `No metadata files were reachable via tokenURI. Checked candidates: ${candidateIds.join(
            ", ",
          )}. Details: ${lines}`,
          variant: "destructive",
        });
      }

      // Optionally update DB records for convenience (not required for on-chain resolution)
      try {
        const exampleUri = `ipfs://${cid}/1.json`;
        await supabase.from("nfts").update({ metadata_uri: exampleUri, updated_at: new Date().toISOString() }).match({
          contract_address: contractAddress.toLowerCase(),
        });
      } catch (dbErr) {
        console.warn("DB update after metadata upload failed:", dbErr);
      }
    } catch (err: any) {
      console.error("Metadata upload failed:", err);
      toast({ title: "Upload failed", description: err?.message || "Failed to upload metadata to IPFS", variant: "destructive" });
    } finally {
      setUploadingMetadata(false);
    }
  };

  // Safe native input change handlers
  const onImageFilesChange = (e: ChangeEvent<HTMLInputElement>) => setImageFiles(e.target.files);
  const onMetadataFilesChange = (e: ChangeEvent<HTMLInputElement>) => setMetadataFiles(e.target.files);

  return (
    <Card className="border-2">
      <CardHeader className="space-y-1 pb-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <CardTitle className="text-xl flex items-center gap-2">
              <Rocket className="w-5 h-5 text-primary" />
              Upload NFT Assets
            </CardTitle>
            <CardDescription>
              Deploy your collection's images and metadata to IPFS in 2 simple steps
            </CardDescription>
          </div>
          <Badge variant="outline" className="text-xs">
            {contractName || "Collection"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Progress Indicator */}
        <div className="flex items-center gap-2">
          <div className={`flex items-center justify-center w-8 h-8 rounded-full border-2 font-semibold text-sm transition-all ${
            imagesIpfsCID 
              ? 'bg-green-500 border-green-500 text-white' 
              : currentStep === 1 
                ? 'bg-primary border-primary text-primary-foreground' 
                : 'border-muted-foreground/30 text-muted-foreground'
          }`}>
            {imagesIpfsCID ? <CheckCircle2 className="w-5 h-5" /> : '1'}
          </div>
          <div className={`h-0.5 flex-1 transition-all ${imagesIpfsCID ? 'bg-green-500' : 'bg-muted'}`} />
          <div className={`flex items-center justify-center w-8 h-8 rounded-full border-2 font-semibold text-sm transition-all ${
            metadataIpfsCID 
              ? 'bg-green-500 border-green-500 text-white' 
              : currentStep === 2 
                ? 'bg-primary border-primary text-primary-foreground' 
                : 'border-muted-foreground/30 text-muted-foreground'
          }`}>
            {metadataIpfsCID ? <CheckCircle2 className="w-5 h-5" /> : '2'}
          </div>
        </div>

        {/* Step 1: Images */}
        <div className={`space-y-4 p-4 rounded-lg border-2 transition-all ${
          currentStep === 1 ? 'border-primary bg-primary/5' : imagesIpfsCID ? 'border-green-500/50 bg-green-500/5' : 'border-muted bg-muted/20'
        }`}>
          <div className="flex items-start gap-3">
            <div className="mt-1">
              <FileImage className={`w-5 h-5 ${imagesIpfsCID ? 'text-green-600' : 'text-primary'}`} />
            </div>
            <div className="flex-1 space-y-3">
              <div>
                <h3 className="font-semibold text-base flex items-center gap-2">
                  Step 1: Upload Images
                  {imagesIpfsCID && <CheckCircle2 className="w-4 h-4 text-green-600" />}
                </h3>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Select the folder containing your NFT image files
                </p>
              </div>

              {!imagesIpfsCID ? (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="images-input" className="text-sm font-medium">
                      Choose Images Folder
                    </Label>
                    <div className="relative">
                      <input
                        id="images-input"
                        type="file"
                        multiple
                        onChange={onImageFilesChange}
                        {...({ webkitdirectory: true } as any)}
                        className="w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 file:cursor-pointer cursor-pointer"
                      />
                    </div>
                    {imageFiles && imageFiles.length > 0 && (
                      <div className="flex items-center gap-2 text-sm text-green-600">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{imageFiles.length} file{imageFiles.length !== 1 ? 's' : ''} selected</span>
                      </div>
                    )}
                  </div>

                  <Button 
                    onClick={handleImagesUpload} 
                    disabled={uploadingImages || !imageFiles || !address}
                    className="w-full"
                    size="lg"
                  >
                    {uploadingImages ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Uploading to IPFS...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 mr-2" />
                        Upload Images
                      </>
                    )}
                  </Button>
                </>
              ) : (
                <Alert className="bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800">
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-900 dark:text-green-100">
                    <div className="space-y-2">
                      <p className="font-medium">Images uploaded successfully!</p>
                      <div className="flex items-center gap-2 text-xs">
                        <code className="bg-green-100 dark:bg-green-900/30 px-2 py-1 rounded break-all">
                          {imagesIpfsCID}
                        </code>
                        <a
                          href={imagesIpfsCID}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 text-green-700 hover:underline whitespace-nowrap"
                        >
                          View <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </AlertDescription>
                </Alert>
              )}
            </div>
          </div>
        </div>

        {/* Step 2: Metadata */}
        <div className={`space-y-4 p-4 rounded-lg border-2 transition-all ${
          currentStep === 2 ? 'border-primary bg-primary/5' : metadataIpfsCID ? 'border-green-500/50 bg-green-500/5' : 'border-muted bg-muted/20 opacity-60'
        }`}>
          <div className="flex items-start gap-3">
            <div className="mt-1">
              <FileJson className={`w-5 h-5 ${metadataIpfsCID ? 'text-green-600' : 'text-primary'}`} />
            </div>
            <div className="flex-1 space-y-3">
              <div>
                <h3 className="font-semibold text-base flex items-center gap-2">
                  Step 2: Upload Metadata & Set Base URI
                  {metadataIpfsCID && <CheckCircle2 className="w-4 h-4 text-green-600" />}
                </h3>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Upload JSON metadata files and configure on-chain base URI
                </p>
              </div>

              {currentStep < 2 && !metadataIpfsCID && (
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertDescription className="text-sm">
                    Complete Step 1 first to unlock metadata upload
                  </AlertDescription>
                </Alert>
              )}

              {(currentStep === 2 || metadataIpfsCID) && !metadataIpfsCID && (
                <>
                  <Alert className="bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800">
                    <Info className="h-4 w-4 text-blue-600" />
                    <AlertDescription className="text-xs text-blue-900 dark:text-blue-100">
                      <strong>Important:</strong> Name your JSON files by token ID (0.json, 1.json, 2.json, etc.)
                    </AlertDescription>
                  </Alert>

                  <div className="space-y-2">
                    <Label htmlFor="metadata-input" className="text-sm font-medium">
                      Choose Metadata Folder
                    </Label>
                    <div className="relative">
                      <input
                        id="metadata-input"
                        type="file"
                        multiple
                        onChange={onMetadataFilesChange}
                        {...({ webkitdirectory: true } as any)}
                        className="w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 file:cursor-pointer cursor-pointer"
                      />
                    </div>
                    {metadataFiles && metadataFiles.length > 0 && (
                      <div className="flex items-center gap-2 text-sm text-green-600">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{metadataFiles.length} file{metadataFiles.length !== 1 ? 's' : ''} selected</span>
                      </div>
                    )}
                  </div>

                  <Button
                    onClick={handleMetadataUploadAndSetBaseURI}
                    disabled={uploadingMetadata || !metadataFiles || isSettingBaseURI || !address}
                    className="w-full"
                    size="lg"
                  >
                    {uploadingMetadata || isSettingBaseURI ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        {uploadingMetadata ? 'Uploading...' : 'Setting Base URI...'}
                      </>
                    ) : (
                      <>
                        <Rocket className="w-4 h-4 mr-2" />
                        Upload & Deploy
                      </>
                    )}
                  </Button>

                  <Alert variant="default" className="bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800">
                    <Info className="h-4 w-4 text-amber-600" />
                    <AlertDescription className="text-xs text-amber-900 dark:text-amber-100">
                      This will upload your metadata and attempt to set the base URI on-chain. You must be the contract owner.
                    </AlertDescription>
                  </Alert>
                </>
              )}

              {metadataIpfsCID && (
                <Alert className="bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800">
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-900 dark:text-green-100">
                    <div className="space-y-2">
                      <p className="font-medium">Metadata deployed successfully! 🎉</p>
                      <div className="flex items-center gap-2 text-xs">
                        <code className="bg-green-100 dark:bg-green-900/30 px-2 py-1 rounded break-all">
                          {metadataIpfsCID}
                        </code>
                        <a
                          href={metadataIpfsCID}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 text-green-700 hover:underline whitespace-nowrap"
                        >
                          View <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <p className="text-xs">Your NFTs are now live with metadata!</p>
                    </div>
                  </AlertDescription>
                </Alert>
              )}
            </div>
          </div>
        </div>

        {/* Quick Tips */}
        {!metadataIpfsCID && (
          <Alert variant="default">
            <Info className="h-4 w-4" />
            <AlertDescription className="text-xs">
              <strong>Pro Tip:</strong> Make sure your metadata JSON files reference the correct image IPFS URLs. 
              You can use the images CID from Step 1 in your metadata files.
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}