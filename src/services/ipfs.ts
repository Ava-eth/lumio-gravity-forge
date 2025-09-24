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
  private static readonly PINATA_API_KEY = ""; // TODO: Add Pinata API key
  private static readonly PINATA_SECRET = ""; // TODO: Add Pinata secret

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
      
      // Fallback: Use browser-based IPFS client (for demo purposes)
      return this.uploadToLocalIPFS(file);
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
      
      // Fallback: Create a mock metadata URL for demo
      const metadataStr = JSON.stringify(metadata, null, 2);
      const mockHash = `demo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      return {
        hash: mockHash,
        url: `ipfs://${mockHash}`,
        size: metadataStr.length
      };
    }
  }

  private static async uploadToLocalIPFS(file: File): Promise<IPFSUploadResult> {
    // Fallback method for demo - creates a mock IPFS hash
    const fileBuffer = await file.arrayBuffer();
    const hashArray = Array.from(new Uint8Array(fileBuffer.slice(0, 8)));
    const mockHash = 'Qm' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('') + Math.random().toString(36).substr(2, 9);
    
    return {
      hash: mockHash,
      url: `ipfs://${mockHash}`,
      size: file.size
    };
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