// IPFS configuration and utilities
const IPFS_GATEWAYS = [
  "https://ipfs.io/ipfs/",
  "https://gateway.pinata.cloud/ipfs/",
  "https://cloudflare-ipfs.com/ipfs/"
];

export interface IPFSUploadResult {
  hash: string;
  url: string;
  size: number;
}

export interface NFTMetadata {
  name: string;
  description: string;
  image: string;
  attributes: Array<{
    trait_type: string;
    value: string | number;
  }>;
  external_url?: string;
  background_color?: string;
  animation_url?: string;
}

class IPFSService {
  private static readonly MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
  private static readonly PINATA_API_KEY = "14fa340010711dda06e5"; // TODO: Add Pinata API key
  private static readonly PINATA_SECRET = "b3f04026f21cb36a0f1a6c38d20e6dd539f2cf1783d57dd11a1a8cc40458b284"; // TODO: Add Pinata secret

  static async uploadFile(file: File): Promise<IPFSUploadResult> {
    if (file.size > this.MAX_FILE_SIZE) {
      throw new Error(`File size exceeds maximum limit of 5MB. Current size: ${(file.size / (1024 * 1024)).toFixed(2)}MB`);
    }

    try {
      // Using Pinata for IPFS uploads
      const formData = new FormData();
      formData.append('file', file);
      
      const pinataMetadata = JSON.stringify({
        name: file.name,
        keyvalues: {
          uploadedAt: new Date().toISOString(),
          originalName: file.name,
          size: file.size.toString()
        }
      });
      formData.append('pinataMetadata', pinataMetadata);

      const response = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
        method: 'POST',
        headers: {
          'pinata_api_key': this.PINATA_API_KEY,
          'pinata_secret_api_key': this.PINATA_SECRET,
        },
        body: formData
      });

      if (!response.ok) {
        throw new Error(`IPFS upload failed: ${response.statusText}`);
      }

      const result = await response.json();
      
      return {
        hash: result.IpfsHash,
        url: `${IPFS_GATEWAYS[0]}${result.IpfsHash}`,
        size: file.size
      };
    } catch (error) {
      console.error('IPFS upload error:', error);
      throw new Error('Failed to upload to IPFS. Please try again.');
    }
  }

  static async uploadJSON(metadata: NFTMetadata): Promise<IPFSUploadResult> {
    try {
      const jsonString = JSON.stringify(metadata, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      
      const formData = new FormData();
      formData.append('file', blob, 'metadata.json');
      
      const pinataMetadata = JSON.stringify({
        name: 'NFT Metadata',
        keyvalues: {
          uploadedAt: new Date().toISOString(),
          type: 'metadata'
        }
      });
      formData.append('pinataMetadata', pinataMetadata);

      const response = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
        method: 'POST',
        headers: {
          'pinata_api_key': this.PINATA_API_KEY,
          'pinata_secret_api_key': this.PINATA_SECRET,
        },
        body: formData
      });

      if (!response.ok) {
        throw new Error(`Metadata upload failed: ${response.statusText}`);
      }

      const result = await response.json();
      
      return {
        hash: result.IpfsHash,
        url: `${IPFS_GATEWAYS[0]}${result.IpfsHash}`,
        size: jsonString.length
      };
    } catch (error) {
      console.error('Metadata upload error:', error);
      throw new Error('Failed to upload metadata to IPFS. Please try again.');
    }
  }


  static validateFileType(file: File): boolean {
    const allowedTypes = [
      'image/jpeg',
      'image/jpg', 
      'image/png',
      'image/gif',
      'image/webp',
      'image/svg+xml',
      'video/mp4',
      'video/webm',
      'audio/mpeg',
      'audio/wav',
      'application/pdf'
    ];
    
    return allowedTypes.includes(file.type);
  }

  static formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}

export default IPFSService;
