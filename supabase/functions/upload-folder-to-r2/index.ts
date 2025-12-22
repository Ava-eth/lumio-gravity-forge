import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { encode as hexEncode } from "https://deno.land/std@0.168.0/encoding/hex.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Helper to create HMAC-SHA256
async function hmacSha256(key: ArrayBuffer | Uint8Array, message: string): Promise<ArrayBuffer> {
  // Convert Uint8Array to ArrayBuffer by copying data (avoids SharedArrayBuffer type issues)
  const keyBuffer = key instanceof Uint8Array 
    ? new Uint8Array(key).buffer as ArrayBuffer
    : key;
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyBuffer,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(message));
}

// Helper to create SHA256 hash
async function sha256(message: string | ArrayBuffer): Promise<string> {
  const data = typeof message === "string" ? new TextEncoder().encode(message) : message;
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return new TextDecoder().decode(hexEncode(new Uint8Array(hashBuffer)));
}

// Get signing key for AWS Signature V4
async function getSigningKey(secretKey: string, dateStamp: string, region: string, service: string): Promise<ArrayBuffer> {
  const kDate = await hmacSha256(new TextEncoder().encode("AWS4" + secretKey), dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, service);
  const kSigning = await hmacSha256(kService, "aws4_request");
  return kSigning;
}

// Upload a single file to R2
async function uploadFileToR2(
  file: File,
  fileName: string,
  config: {
    accountId: string;
    accessKeyId: string;
    secretAccessKey: string;
    bucketName: string;
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const host = `${config.accountId}.r2.cloudflarestorage.com`;
    const region = "auto";
    const service = "s3";
    const method = "PUT";
    const path = `/${config.bucketName}/${fileName}`;
    const contentType = file.type || 'application/octet-stream';

    const fileBuffer = await file.arrayBuffer();
    const fileBytes = new Uint8Array(fileBuffer);

    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.substring(0, 8);

    const payloadHash = await sha256(fileBuffer);

    // URL-encode the path for signature calculation (AWS Signature V4 requirement)
    // encodeURIComponent encodes spaces as %20, which is required for signature
    const pathParts = path.split('/').map(part => encodeURIComponent(part)).join('/');
    const canonicalUri = pathParts;
    const canonicalQuerystring = '';
    const canonicalHeaders = `content-type:${contentType}\nhost:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
    const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';
    
    const canonicalRequest = `${method}\n${canonicalUri}\n${canonicalQuerystring}\n${canonicalHeaders}\n${signedHeaders}\n${payloadHash}`;

    const algorithm = 'AWS4-HMAC-SHA256';
    const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
    const canonicalRequestHash = await sha256(canonicalRequest);
    const stringToSign = `${algorithm}\n${amzDate}\n${credentialScope}\n${canonicalRequestHash}`;

    const signingKey = await getSigningKey(config.secretAccessKey, dateStamp, region, service);
    const signatureBuffer = await hmacSha256(signingKey, stringToSign);
    const signature = new TextDecoder().decode(hexEncode(new Uint8Array(signatureBuffer)));

    const authorizationHeader = `${algorithm} Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const r2Endpoint = `https://${host}${path}`;

    const uploadResponse = await fetch(r2Endpoint, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
        'Host': host,
        'x-amz-content-sha256': payloadHash,
        'x-amz-date': amzDate,
        'Authorization': authorizationHeader,
      },
      body: fileBytes,
    });

    if (!uploadResponse.ok) {
      const errorText = await uploadResponse.text();
      return { success: false, error: `R2 upload failed: ${uploadResponse.status} ${errorText}` };
    }

    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Upload folder to R2 function called');
    
    const R2_ACCOUNT_ID = Deno.env.get('R2_ACCOUNT_ID')?.trim();
    const R2_ACCESS_KEY_ID = Deno.env.get('R2_ACCESS_KEY_ID')?.trim();
    const R2_SECRET_ACCESS_KEY = Deno.env.get('R2_SECRET_ACCESS_KEY')?.trim();
    const R2_BUCKET_NAME = Deno.env.get('R2_BUCKET_NAME')?.trim();
    const R2_PUBLIC_URL = Deno.env.get('R2_PUBLIC_URL')?.trim();

    if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
      console.error('R2 credentials not configured');
      return new Response(
        JSON.stringify({ error: 'R2 credentials not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const formData = await req.formData();
    const files = formData.getAll('files') as File[];
    const paths = formData.getAll('paths') as string[];  // Relative paths for folder structure
    const folderName = (formData.get('folder') as string) || 'nft-metadata';
    const pinataMetadata = formData.get('pinataMetadata') as string;
    const preserveStructure = formData.get('preserveStructure') === 'true';
    const sharedFolderId = formData.get('sharedFolderId') as string | null;  // For batched uploads

    if (!files || files.length === 0) {
      return new Response(
        JSON.stringify({ error: 'No files provided' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate paths array if provided
    const hasPaths = paths.length > 0 && paths.length === files.length;
    
    console.log(`Uploading ${files.length} files to R2 folder: ${folderName}, preserveStructure: ${preserveStructure}, hasPaths: ${hasPaths}, sharedFolderId: ${sharedFolderId || 'none'}`);

    // Parse metadata if provided
    let metadata: any = {};
    if (pinataMetadata) {
      try {
        metadata = JSON.parse(pinataMetadata);
      } catch (e) {
        console.warn('Failed to parse pinataMetadata:', e);
      }
    }

    // Use shared folder ID if provided (for batched uploads), otherwise generate new one
    const folderId = sharedFolderId || (() => {
      const timestamp = Date.now();
      const randomStr = Math.random().toString(36).substring(2, 10);
      return `${timestamp}-${randomStr}`;
    })();
    const basePath = `${folderName}/${folderId}`;

    const config = {
      accountId: R2_ACCOUNT_ID,
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY,
      bucketName: R2_BUCKET_NAME,
    };

    const uploadedFiles: { name: string; url: string; size: number; path?: string }[] = [];
    const errors: string[] = [];

    // Upload each file
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      
      // Determine the file path within the folder
      let filePath: string;
      
      if (hasPaths && preserveStructure) {
        // Use the relative path from the frontend (preserves folder structure)
        // paths[i] could be "myFolder/subfolder/file.png" or just "file.png"
        const relativePath = paths[i];
        
        // Remove the root folder name if present (e.g., "myFolder/subfolder/file.png" -> "subfolder/file.png")
        // This is because webkitRelativePath includes the selected folder name
        const pathParts = relativePath.split('/');
        const pathWithoutRoot = pathParts.length > 1 ? pathParts.slice(1).join('/') : relativePath;
        
        filePath = pathWithoutRoot;
      } else {
        // Flat upload - just use the filename
        const originalName = (file as any).webkitRelativePath || file.name;
        filePath = originalName.split('/').pop() || originalName;
      }
      
      const fullPath = `${basePath}/${filePath}`;

      console.log(`Uploading: ${filePath} (${file.size} bytes) -> ${fullPath}`);

      const result = await uploadFileToR2(file, fullPath, config);
      
      if (result.success) {
        uploadedFiles.push({
          name: filePath.split('/').pop() || filePath,  // Just the filename for display
          url: `${R2_PUBLIC_URL}/${fullPath}`,
          size: file.size,
          path: filePath,  // Include the relative path in the response
        });
      } else {
        errors.push(`${filePath}: ${result.error}`);
        console.error(`Failed to upload ${filePath}:`, result.error);
      }
    }

    if (uploadedFiles.length === 0) {
      return new Response(
        JSON.stringify({ 
          error: 'All uploads failed', 
          details: errors 
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // For backwards compatibility with IPFS-based code, return IpfsHash-like response
    // The folderId acts like a CID
    const baseUrl = `${R2_PUBLIC_URL}/${basePath}`;

    console.log(`Upload successful: ${uploadedFiles.length}/${files.length} files uploaded to ${baseUrl}`);

    return new Response(
      JSON.stringify({
        // Backwards compatible with IPFS response format
        IpfsHash: folderId,
        PinSize: uploadedFiles.reduce((sum, f) => sum + f.size, 0),
        Timestamp: new Date().toISOString(),
        url: baseUrl,
        // Additional R2-specific data
        files: uploadedFiles,
        errors: errors.length > 0 ? errors : undefined,
        basePath: basePath,
        folderUrl: baseUrl,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in upload-folder-to-r2 function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
