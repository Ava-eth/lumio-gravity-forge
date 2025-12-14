import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get Pinata credentials from environment
    const PINATA_API_KEY = Deno.env.get('PINATA_API_KEY');
    const PINATA_SECRET = Deno.env.get('PINATA_SECRET');

    if (!PINATA_API_KEY || !PINATA_SECRET) {
      throw new Error('Pinata credentials not configured');
    }

    // Get the form data from the request
    const formData = await req.formData();
    const files = formData.getAll('files');
    const pinataMetadata = formData.get('pinataMetadata');

    if (!files || files.length === 0) {
      throw new Error('No files provided');
    }

    console.log(`Uploading ${files.length} files to Pinata...`);

    // Create a new FormData for Pinata
    const pinataFormData = new FormData();

    // Add each file to the FormData
    for (const file of files) {
      if (file instanceof File) {
        pinataFormData.append('file', file, file.name);
      }
    }

    // Add metadata if provided
    if (pinataMetadata) {
      pinataFormData.append('pinataMetadata', pinataMetadata);
    }

    // Upload to Pinata
    const pinataResponse = await fetch(
      'https://api.pinata.cloud/pinning/pinFileToIPFS',
      {
        method: 'POST',
        headers: {
          'pinata_api_key': PINATA_API_KEY,
          'pinata_secret_api_key': PINATA_SECRET,
        },
        body: pinataFormData,
      }
    );

    if (!pinataResponse.ok) {
      const errorText = await pinataResponse.text();
      console.error('Pinata upload failed:', errorText);
      throw new Error(`Pinata upload failed: ${pinataResponse.statusText}`);
    }

    const result = await pinataResponse.json();
    console.log('Pinata upload successful:', result);

    return new Response(
      JSON.stringify({
        IpfsHash: result.IpfsHash,
        PinSize: result.PinSize,
        Timestamp: result.Timestamp,
        url: `https://gateway.pinata.cloud/ipfs/${result.IpfsHash}`,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error: unknown) {
    console.error('Error in upload-folder-to-ipfs function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to upload folder to IPFS';
    return new Response(
      JSON.stringify({ 
        error: errorMessage,
        details: String(error)
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});
