import React, { ChangeEvent, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Upload, FileJson, ExternalLink } from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { useWriteContract, usePublicClient } from "wagmi";
import { NFT_COLLECTION_ABI } from "@/config/contracts";
import { Loader2 } from "lucide-react";

/**
 * MetadataFolderUpload (enhanced)
 *
 * - Uploads a folder of metadata JSON files to the upload-folder-to-ipfs Supabase Edge Function (Pinata).
 * - Attempts to call setBaseURI(contractAddress, `ipfs://<CID>/`) using the connected wallet (must be owner).
 * - Waits for tx confirmation and then verifies tokenURI and IPFS accessibility for sample token IDs (0,1,tokenCounter-1).
 * - Shows actionable toasts so you know exactly whether explorer should display metadata or why it won't.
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

  // Helper to build FormData and invoke supabase function upload-folder-to-ipfs
  const uploadFilesToPin = async (files: FileList | null, type: "images" | "metadata") => {
    if (!files || files.length === 0) throw new Error("No files selected");

    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      // Preserve relative path if available (webkitRelativePath) so folder structure remains.
      formData.append("files", files[i], (files[i] as any).webkitRelativePath || files[i].name);
    }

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

    const { data, error } = await supabase.functions.invoke("upload-folder-to-ipfs", {
      body: formData as any,
    } as any);

    if (error) throw new Error(error.message || "Pinata upload error");
    if (!data?.IpfsHash) throw new Error("No IpfsHash returned from upload");
    return data.IpfsHash as string;
  };

  // Upload images (Step 1)
  const handleImagesUpload = async () => {
    if (!imageFiles || imageFiles.length === 0) {
      toast({ title: "No images selected", description: "Please select images to upload", variant: "destructive" });
      return;
    }
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to continue",
        variant: "destructive",
      });
      return;
    }

    setUploadingImages(true);
    try {
      const cid = await uploadFilesToPin(imageFiles, "images");
      setImagesIpfsCID(cid);
      toast({ title: "Images uploaded", description: `IPFS CID: ${cid}` });
    } catch (err: any) {
      console.error("Images upload failed:", err);
      toast({
        title: "Upload failed",
        description: err?.message || "Failed to upload images to IPFS",
        variant: "destructive",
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
      toast({
        title: "No metadata files selected",
        description: "Please select JSON metadata files to upload",
        variant: "destructive",
      });
      return;
    }
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to continue",
        variant: "destructive",
      });
      return;
    }

    setUploadingMetadata(true);
    try {
      // Upload metadata folder to Pinata via edge function
      const cid = await uploadFilesToPin(metadataFiles, "metadata");
      setMetadataIpfsCID(cid);

      const baseUri = cid.endsWith("/") ? `ipfs://${cid}` : `ipfs://${cid}/`;
      toast({ title: "Metadata uploaded", description: `IPFS CID: ${cid}. Attempting to set base URI on-chain...` });

      // Try to call setBaseURI on-chain using connected wallet (owner-only)
      setIsSettingBaseURI(true);
      let txHash: string | null = null;
      try {
        const tx = await writeContractAsync({
          address: contractAddress as `0x${string}`,
          abi: NFT_COLLECTION_ABI,
          functionName: "setBaseURI",
          args: [baseUri],
        } as any);
        // writeContractAsync typically returns tx hash string
        txHash = String(tx);
        toast({ title: "setBaseURI tx submitted", description: `Tx: ${txHash}` });
        // Wait for confirmation
        await publicClient.waitForTransactionReceipt({ hash: txHash });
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
      toast({
        title: "Upload failed",
        description: err?.message || "Failed to upload metadata to IPFS",
        variant: "destructive",
      });
    } finally {
      setUploadingMetadata(false);
    }
  };

  // Safe native input change handlers
  const onImageFilesChange = (e: ChangeEvent<HTMLInputElement>) => setImageFiles(e.target.files);
  const onMetadataFilesChange = (e: ChangeEvent<HTMLInputElement>) => setMetadataFiles(e.target.files);

  return (
    <div className="space-y-6">
      <div className="p-4 border rounded-lg">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
            1
          </div>
          <h3 className="font-semibold">Upload Images</h3>
        </div>
        <p className="text-sm text-muted-foreground mb-2">Upload the images for your metadata folder.</p>
        <Label>Images folder</Label>

        <input
          type="file"
          multiple
          onChange={onImageFilesChange}
          {...({ webkitdirectory: true } as any)}
          className="block w-full mt-2"
        />

        <div className="mt-3">
          <Button onClick={handleImagesUpload} disabled={uploadingImages || !imageFiles}>
            {uploadingImages ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Uploading...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" /> Upload Images
              </>
            )}
          </Button>
        </div>
        {imagesIpfsCID && (
          <div className="mt-2 text-sm">
            Uploaded:{" "}
            <a
              href={`https://gateway.pinata.cloud/ipfs/${imagesIpfsCID}`}
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline"
            >
              View images on IPFS <ExternalLink className="inline-block ml-1" />
            </a>
          </div>
        )}
      </div>

      <div className="p-4 border rounded-lg">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
            2
          </div>
          <h3 className="font-semibold">Upload Metadata Folder and Set Base URI</h3>
        </div>
        <p className="text-sm text-muted-foreground mb-2">
          Metadata files must be named by token id (e.g., 1.json, 2.json, ...).
        </p>
        <Label>Metadata folder</Label>

        <input
          type="file"
          multiple
          onChange={onMetadataFilesChange}
          {...({ webkitdirectory: true } as any)}
          className="block w-full mt-2"
        />

        <div className="mt-3 flex gap-2">
          <Button
            onClick={handleMetadataUploadAndSetBaseURI}
            disabled={uploadingMetadata || !metadataFiles || isSettingBaseURI}
          >
            {uploadingMetadata || isSettingBaseURI ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing...
              </>
            ) : (
              <>
                <FileJson className="w-4 h-4 mr-2" /> Upload & Set Base URI
              </>
            )}
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              toast({
                title: "Tip",
                description:
                  "If you're not the contract owner, ask the owner to run 'Set Collection Base URI' with the IPFS CID you just uploaded.",
              })
            }
          >
            How to set base URI
          </Button>
        </div>

        {metadataIpfsCID && (
          <div className="mt-2 text-sm">
            Metadata CID:{" "}
            <a
              href={`https://gateway.pinata.cloud/ipfs/${metadataIpfsCID}`}
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline"
            >
              View on IPFS <ExternalLink className="inline-block ml-1" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
