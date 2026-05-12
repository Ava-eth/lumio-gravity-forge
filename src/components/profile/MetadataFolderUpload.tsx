import React, { ChangeEvent, useState, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { 
  Upload, 
  FileJson, 
  ExternalLink, 
  CheckCircle2, 
  Image as ImageIcon,
  Info,
  Loader2,
  Rocket,
  FileImage,
  AlertCircle,
  FolderOpen
} from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { useWriteContract, usePublicClient, useSwitchChain, useChainId } from "wagmi";
import { NFT_COLLECTION_ABI } from "@/config/contracts";
import { useCollectionChain } from "@/hooks/useCollectionChain";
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
  const { chainId: targetChainId, chainName } = useCollectionChain(contractAddress);
  const currentChainId = useChainId();
  const { switchChainAsync } = useSwitchChain();

  // Refs for hidden file inputs
  const imageInputRef = useRef<HTMLInputElement>(null);
  const metadataInputRef = useRef<HTMLInputElement>(null);
  const imageFolderInputRef = useRef<HTMLInputElement>(null);
  const metadataFolderInputRef = useRef<HTMLInputElement>(null);

  const [imageFiles, setImageFiles] = useState<FileList | null>(null);
  const [metadataFiles, setMetadataFiles] = useState<FileList | null>(null);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadingMetadata, setUploadingMetadata] = useState(false);
  const [imagesIpfsCID, setImagesIpfsCID] = useState<string | null>(null);
  const [metadataIpfsCID, setMetadataIpfsCID] = useState<string | null>(null);
  const [isSettingBaseURI, setIsSettingBaseURI] = useState(false);
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);
  
  // Drag and drop state
  const [isDraggingImages, setIsDraggingImages] = useState(false);
  const [isDraggingMetadata, setIsDraggingMetadata] = useState(false);
  
  // Progress tracking state
  const [uploadProgress, setUploadProgress] = useState<{
    current: number;
    total: number;
    currentFileName: string;
    failedFiles: string[];
  } | null>(null);

  // Note: We use supabase.functions.invoke which handles auth automatically

  // Upload a single file to R2 using supabase.functions.invoke
  const uploadSingleFileToR2 = async (
    file: File,
    folder: string,
    preserveFilename: boolean = false
  ): Promise<{ url: string; fileName: string } | null> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", folder);
    if (preserveFilename) {
      formData.append("preserveFilename", "true");
    }

    try {
      const { data, error } = await supabase.functions.invoke('upload-to-r2', {
        body: formData,
      });

      if (error) {
        console.error(`Failed to upload ${file.name}:`, error);
        return null;
      }

      return { url: data.url, fileName: data.fileName };
    } catch (err) {
      console.error(`Failed to upload ${file.name}:`, err);
      return null;
    }
  };

  // Upload multiple files to R2 in batches (handles large folders)
  const uploadFilesToR2 = async (files: FileList | null, type: "images" | "metadata") => {
    if (!files || files.length === 0) throw new Error("No files selected");

    const folderName = type === "images" ? "nft-images" : "nft-metadata";
    const fileArray = Array.from(files);
    const BATCH_SIZE = 50; // Upload 50 files at a time to avoid Edge Function limits
    
    // Check if this is a folder upload by looking for webkitRelativePath
    const isFolderUpload = fileArray.some(f => (f as any).webkitRelativePath && (f as any).webkitRelativePath.includes('/'));
    
    // Generate a shared folder ID for all batches
    const timestamp = Date.now();
    const randomStr = Math.random().toString(36).substring(2, 10);
    const sharedFolderId = `${timestamp}-${randomStr}`;

    // Progress tracking
    setUploadProgress({
      current: 0,
      total: files.length,
      currentFileName: "Preparing upload...",
      failedFiles: [],
    });

    const allUploadedFiles: { name: string; url: string; size: number; path?: string }[] = [];
    const allErrors: string[] = [];
    let folderUrl = "";

    // Split files into batches
    const batches: File[][] = [];
    const pathBatches: string[][] = [];
    
    for (let i = 0; i < fileArray.length; i += BATCH_SIZE) {
      batches.push(fileArray.slice(i, i + BATCH_SIZE));
      if (isFolderUpload) {
        pathBatches.push(
          fileArray.slice(i, i + BATCH_SIZE).map(f => (f as any).webkitRelativePath || f.name)
        );
      }
    }

    console.log(`Uploading ${fileArray.length} files in ${batches.length} batches of ${BATCH_SIZE}`);

    // Upload each batch sequentially
    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex];
      const paths = pathBatches[batchIndex] || [];
      
      setUploadProgress(prev => prev ? {
        ...prev,
        current: batchIndex * BATCH_SIZE,
        currentFileName: `Batch ${batchIndex + 1}/${batches.length}: ${batch[0]?.name || 'uploading...'}`,
      } : null);

      const formData = new FormData();
      batch.forEach((file, idx) => {
        formData.append("files", file);
        if (isFolderUpload && paths[idx]) {
          formData.append("paths", paths[idx]);
        }
      });
      
      formData.append("folder", folderName);
      formData.append("sharedFolderId", sharedFolderId); // Use same folder for all batches
      
      if (isFolderUpload) {
        formData.append("preserveStructure", "true");
      }

      try {
        const { data, error } = await supabase.functions.invoke("upload-folder-to-r2", {
          body: formData,
        });

        if (error) {
          console.error(`Batch ${batchIndex + 1} upload failed:`, error);
          batch.forEach(f => allErrors.push(`${f.name}: ${error.message || 'Upload failed'}`));
          continue;
        }
        
        if (data?.error) {
          console.error(`Batch ${batchIndex + 1} returned error:`, data.error);
          batch.forEach(f => allErrors.push(`${f.name}: ${data.error}`));
          continue;
        }

        // Collect results
        if (data?.files) {
          allUploadedFiles.push(...data.files);
        }
        if (data?.errors) {
          allErrors.push(...data.errors);
        }
        if (data?.folderUrl && !folderUrl) {
          folderUrl = data.folderUrl;
        }
      } catch (err: any) {
        console.error(`Batch ${batchIndex + 1} exception:`, err);
        batch.forEach(f => allErrors.push(`${f.name}: ${err?.message || 'Network error'}`));
      }
    }

    // Mark progress as complete
    setUploadProgress(prev => prev ? {
      ...prev,
      current: files.length,
      currentFileName: "Complete!",
      failedFiles: allErrors.map(msg => msg.split(":")[0] || msg),
    } : null);

    // Clear progress after a short delay
    setTimeout(() => setUploadProgress(null), 2000);

    if (!folderUrl && allUploadedFiles.length === 0) {
      throw new Error("All uploads failed");
    }

    return {
      folderUrl,
      folderId: sharedFolderId,
      uploadedCount: allUploadedFiles.length,
      failedCount: allErrors.length,
      failedFiles: allErrors.map(msg => msg.split(":")[0] || msg),
    };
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

    // Validate file sizes (1MB limit per file)
    const sizeValidation = validateFileSizes(imageFiles, 1);
    if (!sizeValidation.valid) {
      const fileList = sizeValidation.oversizedFiles
        .slice(0, 5)
        .map(f => `${f.name} (${formatBytes(f.size)})`)
        .join(', ');
      const remaining = sizeValidation.oversizedFiles.length > 5 ? ` and ${sizeValidation.oversizedFiles.length - 5} more` : '';
      
      toast({ 
        title: "Files too large", 
        description: `Each file must be under 1MB. Oversized files: ${fileList}${remaining}`,
        variant: "destructive" 
      });
      return;
    }

    setUploadingImages(true);
    try {
      const { folderUrl, uploadedCount, failedCount, failedFiles } = await uploadFilesToR2(imageFiles, "images");
      setImagesIpfsCID(folderUrl); // Store the full URL instead of just CID
      setCurrentStep(2);
      
      if (failedCount > 0) {
        toast({ 
          title: `⚠️ ${uploadedCount} of ${uploadedCount + failedCount} images uploaded`, 
          description: `Failed files: ${failedFiles.slice(0, 3).join(", ")}${failedFiles.length > 3 ? ` and ${failedFiles.length - 3} more` : ""}`,
          variant: "default"
        });
      } else {
        toast({ 
          title: "✓ Images uploaded successfully!", 
          description: `${uploadedCount} images uploaded to R2 storage. Ready for step 2.` 
        });
      }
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

  // Validate metadata file naming convention
  const validateMetadataFileNames = (files: FileList): { valid: boolean; issues: string[] } => {
    const issues: string[] = [];
    const fileArray = Array.from(files);
    const jsonFiles = fileArray.filter(f => f.name.toLowerCase().endsWith('.json'));
    
    if (jsonFiles.length === 0) {
      issues.push("No JSON files found");
      return { valid: false, issues };
    }

    // Check if files follow numeric naming (0.json, 1.json, etc.)
    const numericPattern = /^(\d+)\.json$/i;
    const numericFiles = jsonFiles.filter(f => {
      const name = f.name.split('/').pop() || f.name; // Handle folder uploads
      return numericPattern.test(name);
    });

    if (numericFiles.length === 0) {
      issues.push(
        `Files should be named: 0.json, 1.json, 2.json, etc. Found: ${jsonFiles.slice(0, 3).map(f => f.name).join(', ')}${jsonFiles.length > 3 ? '...' : ''}`
      );
      return { valid: false, issues };
    }

    if (numericFiles.length < jsonFiles.length) {
      issues.push(
        `Some files don't follow naming convention. Expected: 0.json, 1.json, etc. Found ${numericFiles.length} valid of ${jsonFiles.length} total`
      );
    }

    // Check for sequential numbering
    const tokenIds = numericFiles
      .map(f => {
        const name = f.name.split('/').pop() || f.name;
        const match = name.match(numericPattern);
        return match ? parseInt(match[1]) : -1;
      })
      .filter(id => id >= 0)
      .sort((a, b) => a - b);

    if (tokenIds.length > 0) {
      const hasZero = tokenIds.includes(0);
      if (!hasZero) {
        issues.push("⚠️ Metadata should start from 0.json (found first file: " + tokenIds[0] + ".json)");
      }

      // Check for gaps
      const gaps: number[] = [];
      for (let i = 1; i < tokenIds.length; i++) {
        if (tokenIds[i] - tokenIds[i-1] > 1) {
          gaps.push(tokenIds[i-1] + 1);
        }
      }
      if (gaps.length > 0 && gaps.length < 5) {
        issues.push(`⚠️ Missing token IDs: ${gaps.join(', ')}`);
      }
    }

    return { valid: numericFiles.length > 0, issues };
  };

  // Validate file sizes (1MB limit per file)
  const validateFileSizes = (files: FileList, maxSizeInMB: number = 1): { valid: boolean; oversizedFiles: Array<{ name: string; size: number; maxSize: number }> } => {
    const maxSizeInBytes = maxSizeInMB * 1024 * 1024;
    const fileArray = Array.from(files);
    const oversizedFiles = fileArray
      .filter(f => f.size > maxSizeInBytes)
      .map(f => ({
        name: f.name,
        size: f.size,
        maxSize: maxSizeInBytes
      }));

    return {
      valid: oversizedFiles.length === 0,
      oversizedFiles
    };
  };

  // Format bytes to human readable
  const formatBytes = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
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

    // Validate file names before uploading
    const validation = validateMetadataFileNames(metadataFiles);
    if (!validation.valid) {
      toast({ 
        title: "Invalid file names", 
        description: validation.issues.join('. '),
        variant: "destructive" 
      });
      return;
    }

    // Validate file sizes (1MB limit per file)
    const sizeValidation = validateFileSizes(metadataFiles, 1);
    if (!sizeValidation.valid) {
      const fileList = sizeValidation.oversizedFiles
        .slice(0, 5)
        .map(f => `${f.name} (${formatBytes(f.size)})`)
        .join(', ');
      const remaining = sizeValidation.oversizedFiles.length > 5 ? ` and ${sizeValidation.oversizedFiles.length - 5} more` : '';
      
      toast({ 
        title: "Files too large", 
        description: `Each metadata file must be under 1MB. Oversized files: ${fileList}${remaining}`,
        variant: "destructive" 
      });
      return;
    }

    // Show warning if there are issues but continue
    if (validation.issues.length > 0) {
      toast({ 
        title: "File naming warnings", 
        description: validation.issues.join('. '),
        variant: "default" 
      });
    }

    setUploadingMetadata(true);
    try {
      // Upload metadata folder to R2 via individual file uploads
      const { folderUrl, uploadedCount, failedCount, failedFiles } = await uploadFilesToR2(metadataFiles, "metadata");
      setMetadataIpfsCID(folderUrl);

      if (failedCount > 0) {
        toast({ 
          title: `⚠️ ${uploadedCount} of ${uploadedCount + failedCount} metadata files uploaded`, 
          description: `Failed: ${failedFiles.slice(0, 3).join(", ")}${failedFiles.length > 3 ? ` and ${failedFiles.length - 3} more` : ""}`,
        });
      }

      // R2 returns HTTPS URL, ensure it ends with /
      const baseUri = folderUrl.endsWith("/") ? folderUrl : `${folderUrl}/`;
      toast({ title: "Metadata uploaded", description: `${uploadedCount} files uploaded. Setting base URI on-chain...` });

      // Try to call setBaseURI on-chain using connected wallet (owner-only)
      setIsSettingBaseURI(true);
      let txHash: string | null = null;
      try {
        // Normalize contract address to 0x-prefixed form to satisfy template literal typing
        const normalizedAddress = (contractAddress.startsWith("0x") ? contractAddress : `0x${contractAddress}`) as `0x${string}`;

        // Auto-switch wallet to collection's native chain (Monad/Gravity/Base)
        if (currentChainId !== targetChainId) {
          try {
            toast({ title: `Switching to ${chainName}`, description: `Collection lives on ${chainName} (chainId ${targetChainId}).` });
            await switchChainAsync({ chainId: targetChainId });
          } catch (e: any) {
            throw new Error(`Please switch your wallet to ${chainName} (chainId ${targetChainId}) and retry.`);
          }
        }

        const tx = await writeContractAsync({
          address: normalizedAddress,
          abi: NFT_COLLECTION_ABI,
          functionName: "setBaseURI",
          args: [baseUri],
          chainId: targetChainId,
        } as any);
        // writeContractAsync typically returns a transaction hash or object depending on wagmi version
        txHash = typeof tx === "string" ? tx : String((tx as any).hash || tx);
        toast({ title: "setBaseURI tx submitted", description: `Tx: ${txHash} on ${chainName}` });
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

      // Validate metadata accessibility by testing actual URLs (doesn't require minted tokens)
      // Test a few sample files to ensure they're accessible
      // baseUri already defined above on line 457, reuse it here
      const testFiles = [0, 1, 2].slice(0, Math.min(3, Array.from(metadataFiles).filter(f => f.name.endsWith('.json')).length));
      
      let accessibleCount = 0;
      const testResults: Array<{ tokenId: number; accessible: boolean; error?: string }> = [];

      for (const tokenId of testFiles) {
        const testUrl = `${baseUri}${tokenId}.json`;
        try {
          const res = await fetch(testUrl, { 
            headers: { Accept: "application/json" },
            method: 'HEAD' // Use HEAD to just check if file exists without downloading
          });
          
          if (res.ok) {
            accessibleCount++;
            testResults.push({ tokenId, accessible: true });
          } else {
            testResults.push({ tokenId, accessible: false, error: `HTTP ${res.status}` });
          }
        } catch (err) {
          testResults.push({ tokenId, accessible: false, error: String(err) });
        }
      }

      // Show results
      if (accessibleCount > 0) {
        toast({
          title: "✅ Metadata verified",
          description: `${accessibleCount}/${testFiles.length} test files are accessible at ${baseUri}`,
        });
      } else {
        const failureDetails = testResults
          .filter(r => !r.accessible)
          .map(r => `${r.tokenId}.json: ${r.error}`)
          .join(', ');
        
        toast({
          title: "⚠️ Metadata uploaded but verification failed",
          description: `Files uploaded to R2 but couldn't verify accessibility. This might be due to: 1) Files still propagating, 2) CORS configuration, or 3) File naming. Tested: ${failureDetails}. Base URI has been set on-chain.`,
          variant: "default"
        });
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
                  Select the folder containing your NFT image files (max 1MB per file)
                </p>
              </div>

              {!imagesIpfsCID ? (
                <>
                  <Alert className="bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800">
                    <Info className="h-4 w-4 text-amber-600" />
                    <AlertDescription className="text-xs text-amber-900 dark:text-amber-100">
                      <strong>⚠️ File Size Limit:</strong> Each image must be under 1MB for optimal performance
                    </AlertDescription>
                  </Alert>

                  <div className="space-y-3">
                    <Label className="text-sm font-medium flex items-center gap-2">
                      <FolderOpen className="w-4 h-4" />
                      Select Images
                    </Label>
                    
                    {/* Hidden folder input */}
                    <input
                      ref={imageFolderInputRef}
                      type="file"
                      multiple
                      onChange={onImageFilesChange}
                      // @ts-ignore - webkitdirectory is non-standard but works in modern browsers
                      webkitdirectory=""
                      directory=""
                      style={{ display: 'none' }}
                    />
                    
                    {/* Hidden individual files input */}
                    <input
                      ref={imageInputRef}
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={onImageFilesChange}
                      style={{ display: 'none' }}
                    />
                    
                    {/* Styled drop zone */}
                    <div
                      onDragOver={(e) => { e.preventDefault(); setIsDraggingImages(true); }}
                      onDragLeave={() => setIsDraggingImages(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDraggingImages(false);
                        const items = Array.from(e.dataTransfer.items);
                        if (items.length > 0) {
                          imageFolderInputRef.current?.click();
                        }
                      }}
                      className={`w-full p-6 border-2 border-dashed rounded-lg transition-all ${
                        isDraggingImages 
                          ? 'border-primary bg-primary/10' 
                          : 'border-muted-foreground/25'
                      }`}
                    >
                      <div className="flex flex-col items-center gap-3 text-center">
                        <FolderOpen className={`w-10 h-10 ${
                          isDraggingImages ? 'text-primary' : 'text-muted-foreground'
                        }`} />
                        <div className="space-y-2">
                          <p className="text-sm font-medium">
                            {imageFiles && imageFiles.length > 0 
                              ? `${imageFiles.length} file${imageFiles.length !== 1 ? 's' : ''} selected`
                              : 'Drag and drop a folder here'}
                          </p>
                          {!imageFiles && (
                            <p className="text-xs text-muted-foreground">
                              Or use the buttons below
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                    
                    {/* Action buttons */}
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => imageFolderInputRef.current?.click()}
                        className="flex-1"
                      >
                        <FolderOpen className="w-4 h-4 mr-2" />
                        Select Folder
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => imageInputRef.current?.click()}
                        className="flex-1"
                      >
                        <ImageIcon className="w-4 h-4 mr-2" />
                        Select Files
                      </Button>
                    </div>
                    
                    {imageFiles && imageFiles.length > 0 && (
                      <div className="flex items-center gap-2 text-sm text-green-600">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{imageFiles.length} file{imageFiles.length !== 1 ? 's' : ''} ready to upload</span>
                        <span className="text-xs text-muted-foreground">
                          ({formatBytes(Array.from(imageFiles).reduce((sum, f) => sum + f.size, 0))} total)
                        </span>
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
                        Uploading to R2...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 mr-2" />
                        Upload Images
                      </>
                    )}
                  </Button>
                  
                  {/* Upload Progress */}
                  {uploadingImages && uploadProgress && (
                    <div className="space-y-2 mt-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">
                          Uploading: <span className="font-medium text-foreground">{uploadProgress.currentFileName}</span>
                        </span>
                        <span className="font-medium">
                          {uploadProgress.current} / {uploadProgress.total}
                        </span>
                      </div>
                      <Progress value={(uploadProgress.current / uploadProgress.total) * 100} className="h-2" />
                      {uploadProgress.failedFiles.length > 0 && (
                        <div className="flex items-center gap-1 text-xs text-amber-600">
                          <AlertCircle className="w-3 h-3" />
                          <span>{uploadProgress.failedFiles.length} file(s) failed</span>
                        </div>
                      )}
                    </div>
                  )}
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
          metadataIpfsCID ? 'border-green-500/50 bg-green-500/5' : 'border-primary bg-primary/5'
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

              {!metadataIpfsCID && (
                <>
                  <Alert className="bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800">
                    <Info className="h-4 w-4 text-blue-600" />
                    <AlertDescription className="text-xs text-blue-900 dark:text-blue-100 space-y-2">
                      <div>
                        <strong className="block mb-1">📋 File Requirements:</strong>
                        <ul className="list-disc list-inside space-y-1 ml-2">
                          <li><strong>Naming:</strong> Files must be named: <code className="bg-blue-100 dark:bg-blue-900/30 px-1 py-0.5 rounded">0.json</code>, <code className="bg-blue-100 dark:bg-blue-900/30 px-1 py-0.5 rounded">1.json</code>, <code className="bg-blue-100 dark:bg-blue-900/30 px-1 py-0.5 rounded">2.json</code>, etc.</li>
                          <li><strong>Size:</strong> Each file must be under 1MB</li>
                          <li>Start from 0 and use sequential numbering</li>
                        </ul>
                      </div>
                      <div className="pt-1 border-t border-blue-200 dark:border-blue-700">
                        <strong>Example:</strong> <code className="text-xs">0.json (500KB), 1.json (450KB), 2.json (320KB)</code>
                      </div>
                    </AlertDescription>
                  </Alert>

                  <div className="space-y-3">
                    <Label className="text-sm font-medium flex items-center gap-2">
                      <FolderOpen className="w-4 h-4" />
                      Select Metadata
                    </Label>
                    
                    {/* Hidden folder input */}
                    <input
                      ref={metadataFolderInputRef}
                      type="file"
                      multiple
                      onChange={onMetadataFilesChange}
                      // @ts-ignore - webkitdirectory is non-standard but works in modern browsers
                      webkitdirectory=""
                      directory=""
                      style={{ display: 'none' }}
                    />
                    
                    {/* Hidden individual files input */}
                    <input
                      ref={metadataInputRef}
                      type="file"
                      multiple
                      accept=".json,application/json"
                      onChange={onMetadataFilesChange}
                      style={{ display: 'none' }}
                    />
                    
                    {/* Styled drop zone */}
                    <div
                      onDragOver={(e) => { e.preventDefault(); setIsDraggingMetadata(true); }}
                      onDragLeave={() => setIsDraggingMetadata(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDraggingMetadata(false);
                        const items = Array.from(e.dataTransfer.items);
                        if (items.length > 0) {
                          metadataFolderInputRef.current?.click();
                        }
                      }}
                      className={`w-full p-6 border-2 border-dashed rounded-lg transition-all ${
                        isDraggingMetadata 
                          ? 'border-primary bg-primary/10' 
                          : 'border-muted-foreground/25'
                      }`}
                    >
                      <div className="flex flex-col items-center gap-3 text-center">
                        <FolderOpen className={`w-10 h-10 ${
                          isDraggingMetadata ? 'text-primary' : 'text-muted-foreground'
                        }`} />
                        <div className="space-y-2">
                          <p className="text-sm font-medium">
                            {metadataFiles && metadataFiles.length > 0 
                              ? `${metadataFiles.length} file${metadataFiles.length !== 1 ? 's' : ''} selected`
                              : 'Drag and drop a folder here'}
                          </p>
                          {!metadataFiles && (
                            <p className="text-xs text-muted-foreground">
                              Or use the buttons below
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                    
                    {/* Action buttons */}
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => metadataFolderInputRef.current?.click()}
                        className="flex-1"
                      >
                        <FolderOpen className="w-4 h-4 mr-2" />
                        Select Folder
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => metadataInputRef.current?.click()}
                        className="flex-1"
                      >
                        <FileJson className="w-4 h-4 mr-2" />
                        Select Files
                      </Button>
                    </div>
                    
                    {metadataFiles && metadataFiles.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm">
                          <CheckCircle2 className="w-4 h-4 text-green-600" />
                          <span className="text-green-600 font-medium">
                            {metadataFiles.length} file{metadataFiles.length !== 1 ? 's' : ''} selected
                          </span>
                          <span className="text-xs text-muted-foreground">
                            ({formatBytes(Array.from(metadataFiles).reduce((sum, f) => sum + f.size, 0))} total)
                          </span>
                        </div>
                        {(() => {
                          const validation = validateMetadataFileNames(metadataFiles);
                          const sizeValidation = validateFileSizes(metadataFiles, 1);
                          const jsonFiles = Array.from(metadataFiles).filter(f => f.name.toLowerCase().endsWith('.json'));
                          const validCount = jsonFiles.filter(f => {
                            const name = f.name.split('/').pop() || f.name;
                            return /^(\d+)\.json$/i.test(name);
                          }).length;
                          
                          return (
                            <div className="text-xs space-y-1">
                              <div className="flex items-center gap-1.5">
                                {validCount === jsonFiles.length ? (
                                  <CheckCircle2 className="w-3 h-3 text-green-600" />
                                ) : (
                                  <AlertCircle className="w-3 h-3 text-amber-600" />
                                )}
                                <span className={validCount === jsonFiles.length ? 'text-green-600' : 'text-amber-600'}>
                                  {validCount} of {jsonFiles.length} files correctly named
                                </span>
                              </div>
                              {!sizeValidation.valid && (
                                <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded p-2">
                                  <div className="text-red-800 dark:text-red-200 flex items-start gap-1">
                                    <AlertCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                                    <span>
                                      {sizeValidation.oversizedFiles.length} file{sizeValidation.oversizedFiles.length !== 1 ? 's' : ''} exceed 1MB limit: {
                                        sizeValidation.oversizedFiles.slice(0, 2).map(f => `${f.name} (${formatBytes(f.size)})`).join(', ')
                                      }{sizeValidation.oversizedFiles.length > 2 ? ` and ${sizeValidation.oversizedFiles.length - 2} more` : ''}
                                    </span>
                                  </div>
                                </div>
                              )}
                              {validation.issues.length > 0 && sizeValidation.valid && (
                                <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded p-2 space-y-1">
                                  {validation.issues.map((issue, i) => (
                                    <div key={i} className="text-amber-800 dark:text-amber-200 flex items-start gap-1">
                                      <AlertCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                                      <span>{issue}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })()}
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
                        {uploadingMetadata ? 'Uploading to R2...' : 'Setting Base URI...'}
                      </>
                    ) : (
                      <>
                        <Rocket className="w-4 h-4 mr-2" />
                        Upload & Deploy
                      </>
                    )}
                  </Button>

                  {/* Upload Progress for Metadata */}
                  {uploadingMetadata && uploadProgress && (
                    <div className="space-y-2 mt-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">
                          Uploading: <span className="font-medium text-foreground">{uploadProgress.currentFileName}</span>
                        </span>
                        <span className="font-medium">
                          {uploadProgress.current} / {uploadProgress.total}
                        </span>
                      </div>
                      <Progress value={(uploadProgress.current / uploadProgress.total) * 100} className="h-2" />
                      {uploadProgress.failedFiles.length > 0 && (
                        <div className="flex items-center gap-1 text-xs text-amber-600">
                          <AlertCircle className="w-3 h-3" />
                          <span>{uploadProgress.failedFiles.length} file(s) failed</span>
                        </div>
                      )}
                    </div>
                  )}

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