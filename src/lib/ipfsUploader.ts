/**
 * IPFS Uploader - Handles metadata and image uploads to IPFS/R2
 * Integrates with Supabase Edge Functions for secure uploads
 */

import { supabase } from '@/integrations/supabase/client';

export interface UploadResult {
  success: boolean;
  cid?: string;
  url?: string;
  error?: string;
}

export interface MetadataFile {
  name: string;
  content: Record<string, unknown>;
}

export interface ImageFile {
  name: string;
  data: string; // base64 or blob URL
  type: string; // 'image/png', 'image/svg+xml', etc.
}

/**
 * Upload a folder of metadata files to IPFS
 */
export async function uploadMetadataFolder(
  files: MetadataFile[],
  walletAddress: string
): Promise<UploadResult> {
  try {
    // Create FormData with metadata files
    const formData = new FormData();
    
    files.forEach(file => {
      const blob = new Blob([JSON.stringify(file.content, null, 2)], { type: 'application/json' });
      formData.append('files', blob, file.name);
    });

    // Add metadata for Pinata
    const pinataMetadata = JSON.stringify({
      name: `Metadata Folder - ${walletAddress.slice(0, 8)}`,
      keyvalues: {
        uploader: walletAddress,
        type: 'metadata_folder',
      },
    });
    formData.append('pinataMetadata', pinataMetadata);

    // Call Supabase Edge Function
    const { data, error } = await supabase.functions.invoke('upload-folder-to-ipfs', {
      body: formData,
    });

    if (error) {
      console.error('Upload error:', error);
      return {
        success: false,
        error: error.message || 'Upload failed',
      };
    }

    return {
      success: true,
      cid: data.IpfsHash,
      url: `ipfs://${data.IpfsHash}/`,
    };
  } catch (error) {
    console.error('Upload exception:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Upload a single file to IPFS
 */
export async function uploadSingleFile(
  content: string,
  filename: string,
  walletAddress: string
): Promise<UploadResult> {
  try {
    // Create FormData with file
    const formData = new FormData();
    const blob = new Blob([content], { type: 'application/octet-stream' });
    formData.append('file', blob, filename);

    // Add metadata for Pinata
    const pinataMetadata = JSON.stringify({
      name: filename,
      keyvalues: {
        uploader: walletAddress,
      },
    });
    formData.append('pinataMetadata', pinataMetadata);

    const { data, error } = await supabase.functions.invoke('upload-to-ipfs', {
      body: formData,
    });

    if (error) {
      return {
        success: false,
        error: error.message || 'Upload failed',
      };
    }

    return {
      success: true,
      cid: data.hash,
      url: `ipfs://${data.hash}`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Convert SVG string to PNG blob
 */
export async function svgToPng(svgString: string, width: number = 400, height: number = 400): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      reject(new Error('Failed to get canvas context'));
      return;
    }

    const img = new Image();
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    img.onload = () => {
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to convert to PNG'));
        }
      }, 'image/png');
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load SVG'));
    };

    img.src = url;
  });
}

/**
 * Batch upload images and metadata together
 */
export async function uploadCompleteCollection(
  metadata: MetadataFile[],
  images: ImageFile[],
  walletAddress: string,
  onProgress?: (current: number, total: number) => void
): Promise<UploadResult> {
  try {
    // Step 1: Upload images first
    const imageUploads: { name: string; cid: string }[] = [];
    
    for (let i = 0; i < images.length; i++) {
      const image = images[i];
      onProgress?.(i + 1, images.length + metadata.length);

      // Convert data URL to blob if needed
      let blob: Blob;
      if (image.data.startsWith('data:')) {
        const response = await fetch(image.data);
        blob = await response.blob();
      } else {
        blob = new Blob([image.data], { type: image.type });
      }

      // Create FormData for single image
      const formData = new FormData();
      formData.append('file', blob, image.name);
      
      const pinataMetadata = JSON.stringify({
        name: image.name,
        keyvalues: {
          uploader: walletAddress,
          type: 'collection_image',
        },
      });
      formData.append('pinataMetadata', pinataMetadata);

      const { data, error } = await supabase.functions.invoke('upload-to-ipfs', {
        body: formData,
      });
      
      if (!error && data?.hash) {
        imageUploads.push({ name: image.name, cid: data.hash });
      } else {
        return {
          success: false,
          error: `Failed to upload image ${image.name}`,
        };
      }
    }

    // Step 2: Update metadata with IPFS image URLs
    const updatedMetadata = metadata.map((meta, idx) => {
      const imageUpload = imageUploads.find(img => img.name === `${idx}.png` || img.name === `${idx}.svg`);
      
      return {
        ...meta,
        content: {
          ...meta.content,
          image: imageUpload ? `ipfs://${imageUpload.cid}` : meta.content.image,
        },
      };
    });

    // Step 3: Upload metadata folder
    const metadataResult = await uploadMetadataFolder(updatedMetadata, walletAddress);
    
    if (!metadataResult.success) {
      return metadataResult;
    }

    onProgress?.(images.length + metadata.length, images.length + metadata.length);

    return {
      success: true,
      cid: metadataResult.cid,
      url: metadataResult.url,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Upload failed',
    };
  }
}

/**
 * Download metadata as JSON files (ZIP)
 */
export function downloadMetadataAsZip(metadata: MetadataFile[], collectionName: string) {
  // Create a simple ZIP-like structure using JSZip would be ideal,
  // but for now we'll download individual files
  metadata.forEach(file => {
    const blob = new Blob([JSON.stringify(file.content, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  });
}

/**
 * Download images as files
 */
export function downloadImages(images: ImageFile[], collectionName: string) {
  images.forEach(image => {
    const a = document.createElement('a');
    a.href = image.data;
    a.download = image.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  });
}
