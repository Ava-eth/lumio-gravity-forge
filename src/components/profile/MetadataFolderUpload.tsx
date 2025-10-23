import React, { ChangeEvent, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Upload, FileJson, ExternalLink } from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { useWriteContract } from "wagmi";
import { NFT_COLLECTION_ABI } from "@/config/contracts";
import { Loader2 } from "lucide-react";

/**
 * MetadataFolderUpload
 *
 * - Uploads a folder of metadata JSON files to the upload-folder-to-ipfs Supabase Edge Function (Pinata).
 * - The folder should contain JSON files named exactly by token id: e.g. 1.json, 2.json, ...
 * - After upload, attempts to call setBaseURI(contractAddress, `ipfs://<CID>/`) using the connected wallet.
 *   This must be called by the contract owner (onlyOwner). If successful, the contract's tokenURI(tokenId) will return ipfs://<CID>/<tokenId>.json.
 *
 * Usage: include in Manage Collection UI. Provide contractAddress and (optionally) contractName.
 */

interface Props {
  contractAddress: string;
  contractName?: string;
}

export function MetadataFolderUpload({ contractAddress, contractName }: Props) {
  const { toast } = useToast();
  const { address } = useWallet();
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
    if (!files || files.length === 0) {
      throw new Error("No files selected");
    }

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

    if (error) {
      throw new Error(error.message || "Pinata upload error");
    }
    if (!data?.IpfsHash) {
      throw new Error("No IpfsHash returned from upload");
    }
    return data.IpfsHash as string;
  };

  // Upload images (Step 1)
  const handleImagesUpload = async () => {
    if (!imageFiles || imageFiles.length === 0) {
      toast({
        title: "No images selected",
        description: "Please select images to upload",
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

    setUploadingImages(true);
    try {
      const cid = await uploadFilesToPin(imageFiles, "images");
      setImagesIpfsCID(cid);
      toast({
        title: "Images uploaded",
        description: `IPFS CID: ${cid}`,
      });
    } catch (err: any) {
      console.error("Images upload failed:", err);
      toast({
        title: "Upload failed",
        description: err.message || "Failed to upload images to IPFS",
        variant: "destructive",
      });
    } finally {
      setUploadingImages(false);
    }
  };

  // Upload metadata folder (Step 2) and attempt to set baseURI on-chain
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
      toast({
        title: "Metadata uploaded",
        description: `IPFS CID: ${cid}. Attempting to set base URI on-chain...`,
      });

      // Try to call setBaseURI on-chain using connected wallet (owner-only)
      setIsSettingBaseURI(true);
      try {
        await writeContractAsync({
          address: contractAddress as `0x${string}`,
          abi: NFT_COLLECTION_ABI,
          functionName: "setBaseURI",
          args: [baseUri],
        } as any);

        toast({
          title: "Base URI set on-chain",
          description: `Contract base URI set to ${baseUri}`,
        });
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

      // Optionally update DB records for convenience (not required for on-chain resolution)
      try {
        // Build a representative metadata_uri for token 1 (if you uploaded per-token files)
        const exampleUri = `ipfs://${cid}/1.json`;
        await supabase
          .from("nfts")
          .update({ metadata_uri: exampleUri, updated_at: new Date().toISOString() })
          .match({ contract_address: contractAddress.toLowerCase() });
      } catch (dbErr) {
        console.warn("DB update after metadata upload failed:", dbErr);
      }
    } catch (err: any) {
      console.error("Metadata upload failed:", err);
      toast({
        title: "Upload failed",
        description: err.message || "Failed to upload metadata to IPFS",
        variant: "destructive",
      });
    } finally {
      setUploadingMetadata(false);
    }
  };

  // Safe native input change handlers
  const onImageFilesChange = (e: ChangeEvent<HTMLInputElement>) => {
    setImageFiles(e.target.files);
  };
  const onMetadataFilesChange = (e: ChangeEvent<HTMLInputElement>) => {
    setMetadataFiles(e.target.files);
  };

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

        {/* Use native input element for directory selection (webkitdirectory is non-standard) */}
        <input
          type="file"
          multiple
          onChange={onImageFilesChange}
          // use any-cast to allow non-standard attribute; browsers that support will accept it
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

        {/* Native input for metadata folder */}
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
            onClick={() => {
              toast({
                title: "Tip",
                description:
                  "If you're not the contract owner, ask the owner to run 'Set Collection Base URI' with the IPFS CID you just uploaded.",
              });
            }}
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
