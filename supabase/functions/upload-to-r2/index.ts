import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { encode as hexEncode } from "https://deno.land/std@0.168.0/encoding/hex.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, accept, x-requested-with',
  'Access-Control-Max-Age': '86400',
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

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Upload to R2 function called');
    console.log('Request method:', req.method);
    console.log('Content-Type:', req.headers.get('content-type'));
    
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

    // Check content type
    const requestContentType = req.headers.get('content-type') || '';
    if (!requestContentType.includes('multipart/form-data')) {
      console.error('Invalid content type:', requestContentType);
      return new Response(
        JSON.stringify({ error: 'Content-Type must be multipart/form-data', received: requestContentType }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let formData;
    try {
      formData = await req.formData();
    } catch (formError) {
      console.error('Failed to parse formData:', formError);
      return new Response(
        JSON.stringify({ error: 'Failed to parse form data', details: String(formError) }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const file = formData.get('file') as File;
    const folder = formData.get('folder') as string || 'uploads';
    const preserveFilename = formData.get('preserveFilename') === 'true';

    if (!file) {
      return new Response(
        JSON.stringify({ error: 'No file provided' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Uploading file: ${file.name}, size: ${file.size}, type: ${file.type}, preserveFilename: ${preserveFilename}`);

    let fileName: string;
    
    if (preserveFilename) {
      // Use original filename (for NFT metadata like 1.json, 2.json, etc.)
      fileName = `${folder}/${file.name}`;
    } else {
      // Generate unique filename with proper extension detection
      const timestamp = Date.now();
      const randomStr = Math.random().toString(36).substring(2, 8);
      
      // Better extension detection - check if filename has a dot and extension after it
      let extension = 'bin';
      const lastDotIndex = file.name.lastIndexOf('.');
      if (lastDotIndex > 0 && lastDotIndex < file.name.length - 1) {
        // File has a proper extension (dot is not at start or end)
        extension = file.name.substring(lastDotIndex + 1).toLowerCase();
      } else if (file.type) {
        // Fall back to MIME type if no extension in filename
        const mimeExtensions: Record<string, string> = {
          'image/png': 'png',
          'image/jpeg': 'jpg',
          'image/jpg': 'jpg',
          'image/gif': 'gif',
          'image/webp': 'webp',
          'image/svg+xml': 'svg',
          'application/json': 'json',
          'text/plain': 'txt',
          'video/mp4': 'mp4',
          'audio/mpeg': 'mp3',
        };
        extension = mimeExtensions[file.type] || 'bin';
      }
      
      fileName = `${folder}/${timestamp}-${randomStr}.${extension}`;
    }
    
    console.log(`Generated filename: ${fileName} (original: ${file.name}, type: ${file.type})`);

    // Read file as ArrayBuffer
    const fileBuffer = await file.arrayBuffer();
    const fileBytes = new Uint8Array(fileBuffer);

    // AWS Signature V4 signing
    const host = `${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
    const region = "auto";
    const service = "s3";
    const method = "PUT";
    const path = `/${R2_BUCKET_NAME}/${fileName}`;
    const contentType = file.type || 'application/octet-stream';

    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.substring(0, 8);

    // Create payload hash
    const payloadHash = await sha256(fileBuffer);

    // Create canonical request
    const canonicalUri = path;
    const canonicalQuerystring = '';
    const canonicalHeaders = `content-type:${contentType}\nhost:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
    const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';
    
    const canonicalRequest = `${method}\n${canonicalUri}\n${canonicalQuerystring}\n${canonicalHeaders}\n${signedHeaders}\n${payloadHash}`;

    // Create string to sign
    const algorithm = 'AWS4-HMAC-SHA256';
    const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
    const canonicalRequestHash = await sha256(canonicalRequest);
    const stringToSign = `${algorithm}\n${amzDate}\n${credentialScope}\n${canonicalRequestHash}`;

    // Calculate signature
    const signingKey = await getSigningKey(R2_SECRET_ACCESS_KEY, dateStamp, region, service);
    const signatureBuffer = await hmacSha256(signingKey, stringToSign);
    const signature = new TextDecoder().decode(hexEncode(new Uint8Array(signatureBuffer)));

    // Create authorization header
    const authorizationHeader = `${algorithm} Credential=${R2_ACCESS_KEY_ID}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    // Upload to R2
    const r2Endpoint = `https://${host}${path}`;
    console.log(`Uploading to: ${r2Endpoint}`);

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
      console.error('R2 upload failed:', errorText);
      return new Response(
        JSON.stringify({ error: `R2 upload failed: ${uploadResponse.status} ${errorText}` }),
        { status: uploadResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Construct public URL
    const publicUrl = `${R2_PUBLIC_URL}/${fileName}`;
    console.log('Upload successful:', publicUrl);

    return new Response(
      JSON.stringify({
        url: publicUrl,
        fileName: fileName,
        size: file.size,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in upload-to-r2 function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
