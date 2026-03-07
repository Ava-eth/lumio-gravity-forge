import { useState, useCallback, useEffect } from "react";
import { Download, FolderOpen, FileJson, Loader2, Upload, Trash2, Eye, EyeOff, CheckCircle2, Link2, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useWallet } from "@/hooks/useWallet";
import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useToast } from "@/hooks/use-toast";
import type { GeneratedImage } from "./AIArtGallery";

interface AIMetadataBuilderProps {
  metadata: Record<string, unknown>[];
  images: GeneratedImage[];
  onClearFolder?: () => void;
}

interface UserCollection {
  contract_address: string;
  contract_name: string;
  contract_symbol: string;
  base_uri?: string;
}

type UploadStep = 'idle' | 'uploading' | 'uploaded' | 'setting-uri' | 'confirming' | 'syncing' | 'done' | 'error';

/**
 * Displays collected metadata + images as a downloadable NFT folder.
 * Packages into sequential naming: 0.png/0.json, 1.png/1.json, etc.
 * Uploads to R2 (reliable) and auto-sets baseURI on the selected collection.
 */
export function AIMetadataBuilder({ metadata, images, onClearFolder }: AIMetadataBuilderProps) {
  const { toast } = useToast();
  const { address } = useWallet();
  const [downloading, setDownloading] = useState(false);
  const [step, setStep] = useState<UploadStep>('idle');
  const [uploadProgress, setUploadProgress] = useState('');
  const [folderUrl, setFolderUrl] = useState('');
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);
  const [collections, setCollections] = useState<UserCollection[]>([]);
  const [selectedCollection, setSelectedCollection] = useState('');
  const [showCollectionPicker, setShowCollectionPicker] = useState(false);
  const [txDone, setTxDone] = useState(false);

  const hasImages = images.length > 0;
  const hasMetadata = metadata.length > 0;

  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({ hash });

  // Fetch user's collections for the picker
  useEffect(() => {
    if (!address) return;
    const fetchCollections = async () => {
      const { data } = await (supabase as any)
        .from('user_contracts')
        .select('contract_address, contract_name, contract_symbol, base_uri')
        .eq('deployer_address', address.toLowerCase())
        .order('deployed_at', { ascending: false });
      if (data) setCollections(data as UserCollection[]);
    };
    fetchCollections();
  }, [address]);

  // Handle tx confirmation → sync metadata
  useEffect(() => {
    if (isConfirmed && hash && !txDone && folderUrl && selectedCollection) {
      setTxDone(true);
      setStep('syncing');

      const baseUri = folderUrl.endsWith('/') ? folderUrl : `${folderUrl}/`;

      // Update DB + trigger metadata sync
      const finalize = async () => {
        try {
          await supabase
            .from('user_contracts')
            .update({ base_uri: baseUri })
            .eq('contract_address', selectedCollection.toLowerCase())
            .select();

          // Trigger metadata sync
          await supabase.functions.invoke('sync-nft-metadata', {
            body: { collectionAddress: selectedCollection }
          });

          setStep('done');
          toast({
            title: "Metadata set successfully",
            description: `Base URI updated and metadata synced for your collection.`,
          });
        } catch (e) {
          console.error('Post-upload sync error:', e);
          setStep('done'); // Still mark done — on-chain is confirmed
          toast({
            title: "Base URI set on-chain",
            description: "DB sync may have failed — try refreshing your collection page.",
          });
        }
      };
      finalize();
    }
  }, [isConfirmed, hash, txDone, folderUrl, selectedCollection, toast]);

  const svgToPng = useCallback(async (svg: string, width = 512, height = 512): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("No canvas context"));

      const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const img = new window.Image();
      img.onload = () => {
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);
        canvas.toBlob((b) => {
          if (b) resolve(b);
          else reject(new Error("toBlob failed"));
        }, "image/png");
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("SVG render failed"));
      };
      img.src = url;
    });
  }, []);

  const handleDownloadFolder = useCallback(async () => {
    setDownloading(true);
    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();

      if (hasImages) {
        const imgFolder = zip.folder("images");
        for (let i = 0; i < images.length; i++) {
          try {
            const pngBlob = await svgToPng(images[i].svg);
            imgFolder?.file(`${i}.png`, pngBlob);
          } catch (e) {
            console.warn(`Failed to convert image ${i}:`, e);
          }
        }
      }

      const metaFolder = hasImages ? zip.folder("metadata") : zip;
      for (let i = 0; i < metadata.length; i++) {
        const json = JSON.stringify(metadata[i], null, 2);
        metaFolder?.file(`${i}.json`, json);
      }

      const collectionMeta = {
        name: (metadata[0] as any)?.name?.replace(/#\d+$/, '').trim() || "AI Generated Collection",
        description: "NFT collection metadata generated by Lumio AI Market Agent",
        total_supply: Math.max(images.length, metadata.length),
        has_images: hasImages,
        generated_at: new Date().toISOString(),
      };
      zip.file("collection.json", JSON.stringify(collectionMeta, null, 2));

      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      const a = document.createElement("a");
      a.href = url;
      a.download = "nft-collection.zip";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Failed to build ZIP:", e);
    } finally {
      setDownloading(false);
    }
  }, [images, metadata, svgToPng, hasImages]);

  /** Upload images + metadata as a folder to R2, then call setBaseURI on the selected collection */
  const handleUploadAndSetMetadata = useCallback(async () => {
    if (!selectedCollection) {
      toast({ title: "Select a collection", description: "Pick which collection to set metadata for.", variant: "destructive" });
      return;
    }
    if (!address) {
      toast({ title: "Wallet not connected", description: "Connect your wallet first.", variant: "destructive" });
      return;
    }

    setStep('uploading');
    setUploadProgress('Preparing files...');
    setTxDone(false);

    try {
      const formData = new FormData();

      // Convert SVG images to PNGs and add to form
      if (hasImages) {
        setUploadProgress(`Converting ${images.length} images...`);
        for (let i = 0; i < images.length; i++) {
          try {
            const pngBlob = await svgToPng(images[i].svg);
            const file = new File([pngBlob], `${i}.png`, { type: "image/png" });
            formData.append('files', file, `${i}.png`);
          } catch (e) {
            console.warn(`Failed to convert image ${i}:`, e);
          }
        }
      }

      // Build metadata JSONs with R2 image URLs (we'll update after upload)
      // For now, create metadata files. Image URLs will be based on the folder URL.
      setUploadProgress(`Preparing ${metadata.length} metadata files...`);
      for (let i = 0; i < metadata.length; i++) {
        const meta = { ...metadata[i] };
        // Image URL will be set relative — "0.png" in the same folder
        if (hasImages && i < images.length && !(meta as any).image) {
          (meta as any).image = `${i}.png`;
        }
        const jsonBlob = new Blob([JSON.stringify(meta, null, 2)], { type: "application/json" });
        const file = new File([jsonBlob], `${i}.json`, { type: "application/json" });
        formData.append('files', file, `${i}.json`);
      }

      formData.append('folder', 'nft-metadata');
      formData.append('pinataMetadata', JSON.stringify({
        name: `AI Metadata - ${selectedCollection.slice(0, 8)}`,
        keyvalues: {
          contractAddress: selectedCollection.toLowerCase(),
          creatorWallet: address,
          fileCount: String(metadata.length + images.length),
          source: 'lumio-ai',
        },
      }));

      setUploadProgress(`Uploading ${metadata.length + images.length} files to storage...`);

      const { data, error } = await supabase.functions.invoke('upload-folder-to-r2', {
        body: formData,
      });

      if (error) throw new Error(`Upload failed: ${error.message}`);
      if (!data?.folderUrl) throw new Error('No folder URL returned');

      const resultUrl = data.folderUrl;
      setFolderUrl(resultUrl);
      setStep('uploaded');
      setUploadProgress('');

      toast({ title: "Upload complete", description: `${data.files?.length || 0} files uploaded` });

      // Now call setBaseURI on the collection contract
      const baseUri = resultUrl.endsWith('/') ? resultUrl : `${resultUrl}/`;
      setStep('setting-uri');

      writeContract({
        address: selectedCollection as `0x${string}`,
        abi: [{ type: 'function', name: 'setBaseURI', inputs: [{ name: '_newBaseURI', type: 'string' }], outputs: [], stateMutability: 'nonpayable' }] as const,
        functionName: 'setBaseURI',
        args: [baseUri],
      } as any);

      setStep('confirming');

    } catch (e: any) {
      console.error("Upload & set metadata failed:", e);
      setStep('error');
      toast({ title: "Upload failed", description: e.message || "Check console for details.", variant: "destructive" });
    }
  }, [selectedCollection, address, hasImages, images, metadata, svgToPng, writeContract, toast]);

  const totalItems = Math.max(images.length, metadata.length);
  if (totalItems === 0) return null;

  const isUploading = step !== 'idle' && step !== 'done' && step !== 'error';
  const selectedName = collections.find(c => c.contract_address.toLowerCase() === selectedCollection.toLowerCase())?.contract_name;

  return (
    <div className="rounded-xl border border-white/10 bg-gradient-to-br from-orange-500/5 to-purple-500/5 p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-orange-500/20 flex items-center justify-center">
            <FolderOpen className="w-4 h-4 text-orange-400" />
          </div>
          <div>
            <div className="text-sm font-medium text-white">NFT Collection Folder</div>
            <div className="text-xs text-white/50">
              {hasImages && <>{images.length} image{images.length !== 1 ? "s" : ""}</>}
              {hasImages && hasMetadata && <> &middot; </>}
              {hasMetadata && <>{metadata.length} metadata file{metadata.length !== 1 ? "s" : ""}</>}
            </div>
          </div>
        </div>
        {onClearFolder && step === 'idle' && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onClearFolder}
            className="h-7 text-xs text-white/40 hover:text-red-400 hover:bg-red-500/10"
          >
            <Trash2 className="w-3 h-3 mr-1" /> Clear
          </Button>
        )}
      </div>

      {/* File list preview */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[200px] overflow-y-auto pr-1">
        {Array.from({ length: totalItems }, (_, i) => (
          <div
            key={i}
            className={cn(
              "flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-xs cursor-pointer hover:bg-white/10 transition-colors",
              previewIdx === i && "ring-1 ring-orange-400/50 bg-white/10"
            )}
            onClick={() => setPreviewIdx(previewIdx === i ? null : i)}
          >
            {i < images.length ? (
              <div className="w-6 h-6 rounded bg-white/10 overflow-hidden flex-shrink-0">
                <div
                  className="w-full h-full"
                  dangerouslySetInnerHTML={{ __html: images[i].svg }}
                />
              </div>
            ) : (
              <FileJson className="w-4 h-4 text-purple-400 flex-shrink-0" />
            )}
            <div className="truncate">
              {i < images.length && <div className="text-white/70 font-mono">{i}.png</div>}
              {i < metadata.length && (
                <div className="text-white/40 font-mono">{i}.json</div>
              )}
              {i >= images.length && i >= metadata.length && (
                <div className="text-white/40 font-mono">-</div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Inline JSON preview */}
      {previewIdx !== null && previewIdx < metadata.length && (
        <div className="rounded-lg bg-black/40 border border-white/10 p-3 max-h-[200px] overflow-auto">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-mono text-orange-400">{previewIdx}.json</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setPreviewIdx(null)}
              className="h-5 w-5 p-0 text-white/40 hover:text-white"
            >
              <EyeOff className="w-3 h-3" />
            </Button>
          </div>
          <pre className="text-[11px] text-white/70 font-mono whitespace-pre-wrap break-all">
            {JSON.stringify(metadata[previewIdx], null, 2)}
          </pre>
        </div>
      )}

      {/* Collection picker for Upload & Set Metadata */}
      {hasMetadata && address && collections.length > 0 && step !== 'done' && (
        <div className="space-y-2">
          <div className="text-xs text-white/40">Select collection to set metadata on:</div>
          <div className="relative">
            <button
              onClick={() => setShowCollectionPicker(!showCollectionPicker)}
              disabled={isUploading}
              className={cn(
                "w-full flex items-center justify-between rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-xs text-left transition-colors",
                !isUploading && "hover:bg-white/10 cursor-pointer",
                isUploading && "opacity-50 cursor-not-allowed"
              )}
            >
              <span className={selectedCollection ? "text-white" : "text-white/40"}>
                {selectedName ? `${selectedName} (${selectedCollection.slice(0, 6)}...${selectedCollection.slice(-4)})` : "Choose a collection..."}
              </span>
              <ChevronDown className="w-3 h-3 text-white/40" />
            </button>
            {showCollectionPicker && (
              <div className="absolute z-50 w-full mt-1 rounded-lg bg-[#1a1a2e] border border-white/10 shadow-xl max-h-[160px] overflow-y-auto">
                {collections.map((c) => (
                  <button
                    key={c.contract_address}
                    onClick={() => { setSelectedCollection(c.contract_address); setShowCollectionPicker(false); }}
                    className={cn(
                      "w-full text-left px-3 py-2 text-xs hover:bg-white/10 transition-colors flex items-center justify-between",
                      selectedCollection.toLowerCase() === c.contract_address.toLowerCase() && "bg-orange-500/10 text-orange-400"
                    )}
                  >
                    <span className="text-white/80 truncate">{c.contract_name} ({c.contract_symbol})</span>
                    <span className="text-white/30 text-[10px] ml-2 shrink-0">{c.contract_address.slice(0, 6)}...{c.contract_address.slice(-4)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upload progress indicator */}
      {isUploading && (
        <div className="flex items-center gap-2 text-xs text-white/60">
          <Loader2 className="w-3 h-3 animate-spin text-orange-400" />
          <span>
            {step === 'uploading' && (uploadProgress || 'Uploading...')}
            {step === 'uploaded' && 'Upload complete. Setting base URI...'}
            {step === 'setting-uri' && 'Waiting for wallet confirmation...'}
            {step === 'confirming' && 'Confirming transaction on-chain...'}
            {step === 'syncing' && 'Syncing metadata to Lumio...'}
          </span>
        </div>
      )}

      {/* Success state */}
      {step === 'done' && folderUrl && (
        <div className="flex items-center gap-2 rounded-lg bg-green-500/10 border border-green-500/20 px-3 py-2">
          <CheckCircle2 className="w-4 h-4 text-green-400 shrink-0" />
          <div className="text-xs">
            <div className="text-green-400 font-medium">Metadata set on-chain</div>
            <div className="text-white/40 mt-0.5 truncate">
              <Link2 className="w-3 h-3 inline mr-1" />
              {folderUrl}
            </div>
          </div>
        </div>
      )}

      {/* Error state */}
      {step === 'error' && (
        <div className="text-xs text-red-400/80 bg-red-500/10 rounded-lg px-3 py-2">
          Upload failed. You can retry or download the ZIP to upload manually.
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap gap-2 pt-1">
        <Button
          onClick={handleDownloadFolder}
          disabled={downloading || isUploading}
          className="bg-orange-500 hover:bg-orange-600 text-white text-xs h-8"
        >
          {downloading ? (
            <Loader2 className="w-3 h-3 mr-1 animate-spin" />
          ) : (
            <Download className="w-3 h-3 mr-1" />
          )}
          {hasImages ? "Download ZIP" : "Download Metadata"}
        </Button>
        {hasMetadata && address && (
          <Button
            onClick={handleUploadAndSetMetadata}
            disabled={isUploading || step === 'done' || !selectedCollection}
            variant="outline"
            className={cn(
              "text-xs h-8 transition-colors",
              selectedCollection
                ? "border-orange-400/30 text-orange-300 hover:text-orange-200 hover:bg-orange-500/10"
                : "border-white/20 text-white/40 cursor-not-allowed"
            )}
          >
            {isUploading ? (
              <Loader2 className="w-3 h-3 mr-1 animate-spin" />
            ) : step === 'done' ? (
              <CheckCircle2 className="w-3 h-3 mr-1" />
            ) : (
              <Upload className="w-3 h-3 mr-1" />
            )}
            {step === 'done' ? "Metadata Set" : "Upload & Set Metadata"}
          </Button>
        )}
        {step === 'error' && (
          <Button
            onClick={() => { setStep('idle'); setFolderUrl(''); }}
            variant="ghost"
            className="text-xs h-8 text-white/50 hover:text-white"
          >
            Retry
          </Button>
        )}
      </div>
    </div>
  );
}
